/* Google Analytics (GA4) owns website behavior analytics. Standard reporting
   (users, sessions, pages, sources/referrals, engagement) comes from gtag.js
   itself (bootstrapped in /api/config.js); this file sends the site's custom
   behavioral events through that same `gtag()` call. The Google Sheet / Apps
   Script capture layer (ssCapture, /api/confirm) stays focused on structured
   operational records (registrations, forms, requests) and is untouched. */
(function () {
  "use strict";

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

  function track(name, data) {
    var member = currentMember();
    var properties = cleanData(data);
    properties.auth_state = member ? "member" : "anonymous";
    if (member) properties.member_id = member.analyticsId;
    if (typeof window.gtag === "function") {
      window.gtag("event", name, properties);
    }
  }

  window.ssTrack = track;

  /* ---- GA4 User-ID: stitches pre-login (anonymous, client_id-only) activity
     to post-login activity under the same opaque analyticsId, so GA's own
     User-ID reporting can show one continuous journey without ever knowing
     the member's email. Applies to ALL subsequent hits (including GA's own
     automatic pageviews/events), not just the custom events above. Cleared
     on sign-out so a later anonymous session on the same device doesn't
     keep inheriting the previous member's id. ---- */
  function syncUserId() {
    if (typeof window.gtag !== "function") return;
    var member = currentMember();
    window.gtag("set", { user_id: member ? member.analyticsId : null });
  }
  syncUserId();
  window.addEventListener("ss-signed-out", syncUserId);

  function pageName() {
    var path = location.pathname.split("/").pop() || "home.html";
    return path.replace(/\.html$/, "") || "home";
  }

  /* ---- visit context (supplements GA's own session/new-vs-returning data) ---- */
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

  /* ---- member_prompt_viewed: the first-visit welcome/become-a-member modal ---- */
  (function () {
    var announced = false;
    function announce() {
      if (announced) return;
      announced = true;
      track("member_prompt_viewed", { page: pageName() });
    }
    if (document.getElementById("ss-terms-ov")) { announce(); return; }
    var observer = new MutationObserver(function () {
      if (document.getElementById("ss-terms-ov")) {
        announce();
        observer.disconnect();
      }
    });
    observer.observe(document.body || document.documentElement, { childList: true, subtree: true });
    setTimeout(function () { observer.disconnect(); }, 20000);
  })();

  /* ---- member_signup_started: visitor agrees to terms inside that modal,
     revealing the Google button (the modal explicitly frames this as
     "New here? This will create your free membership") ---- */
  document.addEventListener(
    "change",
    function (event) {
      var el = event.target;
      if (el && el.id === "ss-terms-ck" && el.checked) {
        track("member_signup_started", { page: pageName() });
      }
    },
    true
  );

  /* ---- form_started / form_submitted ---- */
  var startedForms = typeof WeakSet === "function" ? new WeakSet() : null;
  document.addEventListener(
    "focusin",
    function (event) {
      var form = event.target && event.target.closest && event.target.closest("form");
      if (!form) return;
      if (startedForms) {
        if (startedForms.has(form)) return;
        startedForms.add(form);
      } else {
        if (form.dataset.ssStarted) return;
        form.dataset.ssStarted = "1";
      }
      track("form_started", {
        page: pageName(),
        form: form.id || form.getAttribute("name") || pageName(),
      });
    },
    true
  );

  document.addEventListener(
    "submit",
    function (event) {
      var form = event.target;
      var flow = new URLSearchParams(location.search).get("flow");
      track("form_submitted", {
        page: pageName(),
        form: form.id || form.getAttribute("name") || pageName(),
        intent: flow === "member" ? "become_member" : "general",
      });
    },
    true
  );

  /* ---- CTA clicks ---- */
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

  /* ---- returning_member_login_selected / login_completed / member_signup_completed ----
     returning_member_login_selected fires from account.js (the persistent
     nav "Sign in" control, explicitly framed as the returning-member route).
     login_completed / member_signup_completed fire here once the server
     confirms whether the Google identity resolved to an existing member. */
  var originalFetch = window.fetch.bind(window);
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
          syncUserId();
          track(result.isNew ? "member_signup_completed" : "login_completed", {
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
