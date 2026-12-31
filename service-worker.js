const CACHE_NAME = "study-material-v3";

const APP_FILES = [
  "./",
  "./index.html",
  "./style.css",
  "./app.js",
  "./manifest.json",
  "./icons/icon-192.png",
  "./icons/icon-512.png"
];

// Temporary storage for shared PDFs
function openInbox() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("StudyMaterialInbox", 1);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains("files")) {
        db.createObjectStore("files", {
          keyPath: "id",
          autoIncrement: true
        });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function receiveSharedFiles(request) {
  try {
    const formData = await request.formData();
    const files = formData.getAll("files");

    const pdfs = files.filter(file =>
      file instanceof File &&
      file.size > 0 &&
      (file.type === "application/pdf" ||
       file.name.toLowerCase().endsWith(".pdf"))
    );

    if (pdfs.length === 0) {
      return new Response("No PDF file received.", {
        status: 400
      });
    }

    const db = await openInbox();

    await new Promise((resolve, reject) => {
      const transaction = db.transaction("files", "readwrite");
      const store = transaction.objectStore("files");

      pdfs.forEach(file => {
        store.add({
          file: file,
          name: file.name,
          type: file.type || "application/pdf",
          receivedAt: Date.now()
        });
      });

      transaction.oncomplete = resolve;
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });

    db.close();

    return Response.redirect(
      new URL("./?shared=1", self.registration.scope),
      303
    );

  } catch (error) {
    return new Response("Could not receive the shared PDF.", {
      status: 500
    });
  }
}

// Install and cache application files
self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(APP_FILES))
      .then(() => self.skipWaiting())
  );
});

// Activate and clean old caches
self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys
          .filter(key => key !== CACHE_NAME)
          .map(key => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

// Receive files shared from Android
self.addEventListener("fetch", event => {
  const url = new URL(event.request.url);

  if (
    event.request.method === "POST" &&
    url.pathname.endsWith("/share-target/")
  ) {
    event.respondWith(receiveSharedFiles(event.request));
    return;
  }

  if (event.request.method !== "GET") return;
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    fetch(event.request)
      .then(response => {
        if (response && response.ok) {
          const copy = response.clone();

          caches.open(CACHE_NAME).then(cache => {
            cache.put(event.request, copy);
          });
        }

        return response;
      })
      .catch(async () => {
        const cached = await caches.match(event.request);

        if (cached) return cached;

        if (event.request.mode === "navigate") {
          return caches.match("./index.html");
        }

        return new Response("Offline: File not available.", {
          status: 503,
          headers: {
            "Content-Type": "text/plain"
          }
        });
      })
  );
});
