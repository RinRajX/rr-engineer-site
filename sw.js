/* RR Engineer Live Shell Service Worker (v2.0.0)
   - Network-first for shell files; cached shell used automatically when offline.
   - Google Apps Script data calls (script.google.com) bypass Service Worker completely (handled by IndexedDB + Conflict-Safe Outbox).
   - Strictly ignores /lab/ so Live and Preview Lab never cross-contaminate. */
var C = "rr-app-v2";
var OLD_CACHES = ["rr-app"];
var SHELL = [
  "./",
  "index.html",
  "app.html",
  "masterbook.html",
  "rr-shim.js",
  "version.json",
  "rr-manifest.json",
  "icons/rr-192.png",
  "icons/rr-512.png"
];

self.addEventListener("install", function(e){
  self.skipWaiting();
  e.waitUntil(
    caches.open(C).then(function(c){
      return Promise.all(SHELL.map(function(u){
        return fetch(u, {cache: "no-cache"}).then(function(r){
          if(r && r.ok) return c.put(u, r);
        }).catch(function(){});
      }));
    })
  );
});

self.addEventListener("activate", function(e){
  e.waitUntil(
    caches.keys().then(function(keys){
      return Promise.all(keys.map(function(k){
        if(OLD_CACHES.indexOf(k) !== -1) return caches.delete(k);
      }));
    }).then(function(){
      return self.clients.claim();
    })
  );
});

self.addEventListener("fetch", function(e){
  var q = e.request;
  if(q.method !== "GET") return;
  var u = new URL(q.url);
  if(u.origin !== location.origin) return;
  if(u.pathname.indexOf("/lab/") !== -1 || /\/lab\.html$/i.test(u.pathname)) return;
  e.respondWith(
    fetch(q, {cache: "no-cache"}).then(function(r){
      if(r && r.ok){
        var k = r.clone();
        caches.open(C).then(function(c){ c.put(q, k); });
      }
      return r;
    }).catch(function(){
      return caches.match(q, {ignoreSearch: true}).then(function(m){
        return m || caches.match("index.html");
      });
    })
  );
});
