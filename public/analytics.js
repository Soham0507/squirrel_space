(function () {
  "use strict";

  var originalFetch = window.fetch.bind(window);
  var pending = [];

  function currentMember() {
    try {
      var user = JSON.parse(localStorage.getItem("ss_user") || "null");
      return user && typeof user.analyticsId === "string" ? user : null;
    } catch (_) {
      return null;
    }
  }

  function cleanData(data) {
    var clean = {};
    Object.keys(data || {}).forEach(function (key) {
      var value = data[key];
      if (
        typeof value === "string" ||
        typeof value === "number" ||
        typeof value === "boolean"
      ) {
        clean[key] = typeof value === "string" ? value.slice(0, 120) : value;
      }
    });
    return clean;
  }

  function send(name, data) {
    var member = currentMember();
    var properties = cleanData(data);
    properties.auth_state = member ? "member" : "anonymous";
    if (member) properties.member_id = member.analyticsId;
    try {
      if (window.umami && typeof window.umami.track === "function") {
        window.umami.track(name, properties);
        return true;
      }
    } catch (_) {}
    return false;
  }

  function track(name, data) {
    if (!send(name, data)) {
      pending.push([name, data]);
      if (pending.length > 30) pending.shift();
    }
  }

  function flush() {
    if (!window.umami || typeof window.umami.track !== "function") return;
    var events = pending.splice(0);
    events.forEach(function (event) {
      send(event[0], event[1]);
    });
  }

  window.ssTrack = track;
  var flushTimer = setInterval(flush, 1000);
  setTimeout(function () {
    clearInterval(flushTimer);
    flush();
  }, 15000);

  function pageName() {
    var path = location.pathname.split("/").pop() || "home.html";
    return path.replace(/\.html$/, "") || "home";
  }

  try {
    if (!sessionStorage.getItem("ss_analytics_visit_context")) {
      var hasVisitedBefore = localStorage.getItem("ss_analytics_seen") === "1";
      localStorage.setItem("ss_analytics_seen", "1");
      sessionStorage.setItem("ss_analytics_visit_context", "1");
      track("visit_context", {
        visitor_type: hasVisitedBefore ? "returning" : "new",
        entry_page: pageName(),
      });
    }
  } catch (_) {}

  function safeDestination(anchor) {
    try {
      var url = new URL(anchor.href, location.href);
      return url.origin === location.origin
        ? url.pathname
        : url.hostname;
    } catch (_) {
      return "unknown";
    }
  }

  document.addEventListener(
    "click",
    function (event) {
      var control = event.target.closest("a,button");
      if (!control) return;
      var isLink = control.tagName === "A";
      var destination = isLink ? safeDestination(control) : "";
      var kind = "button";
      if (isLink) {
        if (control.hasAttribute("download") || /\.pdf$/i.test(destination)) kind = "download";
        else if (/donate|checkout/i.test(destination)) kind = "donate";
        else if (/book-coach|contact|reach-out|employer-inquiry/i.test(destination)) kind = "lead";
        else kind = new URL(control.href, location.href).origin === location.origin ? "internal" : "external";
      }
      track("cta_click", {
        page: pageName(),
        cta_type: kind,
        destination: destination || control.id || "button",
      });
    },
    true
  );

  document.addEventListener(
    "submit",
    function (event) {
      var form = event.target;
      var flow = new URLSearchParams(location.search).get("flow");
      track("form_submit", {
        page: pageName(),
        form: form.id || form.getAttribute("name") || pageName(),
        intent: flow === "member" ? "become_member" : "general",
      });
    },
    true
  );

  window.fetch = function (input, init) {
    var url = typeof input === "string" ? input : input && input.url;
    var request = originalFetch(input, init);

    if (url && url.indexOf("/api/auth/google") !== -1) {
      request
        .then(function (response) {
          return response.clone().json();
        })
        .then(function (result) {
          if (!result || !result.ok || !result.user || !result.user.analyticsId) return;
          try {
            var saved = JSON.parse(localStorage.getItem("ss_user") || "{}");
            saved.analyticsId = result.user.analyticsId;
            saved.name = result.user.name;
            saved.email = result.user.email;
            saved.picture = result.user.picture;
            saved.provider = "google";
            localStorage.setItem("ss_user", JSON.stringify(saved));
          } catch (_) {}
          track(result.isNew ? "member_signup" : "member_login", {
            page: pageName(),
            method: "google",
          });
        })
        .catch(function () {});
    }

    if (url && url.indexOf("/api/create-checkout-session") !== -1) {
      request
        .then(function (response) {
          return response.clone().json();
        })
        .then(function (result) {
          if (result && result.ok) {
            track("donation_checkout_started", { page: pageName() });
          }
        })
        .catch(function () {});
    }

    return request;
  };

  setTimeout(function () {
    track("engaged_visit", { page: pageName(), seconds: 30 });
  }, 30000);

  var depthTracked = false;
  window.addEventListener(
    "scroll",
    function () {
      if (depthTracked) return;
      var available = document.documentElement.scrollHeight - window.innerHeight;
      if (available > 0 && window.scrollY / available >= 0.75) {
        depthTracked = true;
        track("scroll_depth", { page: pageName(), percent: 75 });
      }
    },
    { passive: true }
  );
})();