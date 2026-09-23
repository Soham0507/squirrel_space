/* Persistent account widget — shows "Sign in" for anonymous visitors and an
   avatar/menu for recognized Google members, in the site nav on every page
   (desktop nav-cta and the mobile hamburger menu). Complements the one-time
   welcome modal (home.html etc.), which only ever offers sign-in on a
   visitor's very first, undismissed visit. */
(function () {
  "use strict";

  function getUser() {
    try {
      var u = JSON.parse(localStorage.getItem("ss_user") || "null");
      return u && u.provider === "google" ? u : null;
    } catch (_) {
      return null;
    }
  }

  function initials(name) {
    return (name || "?").trim().charAt(0).toUpperCase() || "?";
  }

  function closePopover() {
    var pop = document.getElementById("ss-acct-pop");
    if (pop && pop.parentNode) pop.parentNode.removeChild(pop);
    document.removeEventListener("click", onDocClick, true);
  }

  function onDocClick(e) {
    var pop = document.getElementById("ss-acct-pop");
    if (!pop) return;
    if (pop.contains(e.target) || e.target.closest(".ss-acct-pill")) return;
    closePopover();
  }

  function positionPopover(pop, anchor) {
    var place = function () {
      var rect = anchor.getBoundingClientRect();
      pop.style.top = window.scrollY + rect.bottom + 8 + "px";
      var left = window.scrollX + rect.right - pop.offsetWidth;
      var maxLeft = window.scrollX + document.documentElement.clientWidth - pop.offsetWidth - 12;
      pop.style.left = Math.max(12, Math.min(left, maxLeft)) + "px";
    };
    place();
    requestAnimationFrame(place);
  }

  function handleCredential(resp) {
    try {
      var parts = resp.credential.split(".");
      var pad = parts[1].replace(/-/g, "+").replace(/_/g, "/");
      while (pad.length % 4) pad += "=";
      var pl = JSON.parse(atob(pad));
      var user = { name: pl.name || pl.email, email: pl.email, picture: pl.picture || "", provider: "google" };
      localStorage.setItem("ss_user", JSON.stringify(user));
      try { localStorage.setItem("ss_terms_accepted", "1"); } catch (_) {}
      fetch("/api/auth/google", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ credential: resp.credential }),
      }).catch(function () {});
      closePopover();
      renderAll();
      try { window.dispatchEvent(new CustomEvent("ss-signed-in", { detail: user })); } catch (_) {}
    } catch (e) {
      console.warn("Google sign-in parse failed", e);
    }
  }

  function openSignInPopover(anchor) {
    var cid = window.SS_GOOGLE_CLIENT_ID;
    try {
      window.ssTrack && window.ssTrack("returning_member_login_selected", { page: location.pathname });
    } catch (_) {}
    var pop = document.createElement("div");
    pop.id = "ss-acct-pop";
    pop.style.cssText =
      "position:absolute;z-index:9998;padding:14px;background:#fff;" +
      "border-radius:14px;box-shadow:0 14px 34px rgba(120,70,30,.18);min-width:250px;text-align:center";
    pop.innerHTML =
      '<p style="font-size:13px;color:#6b5b4b;margin:0 0 10px;font-weight:600">Returning member? Log in with Google.</p>' +
      '<div id="ss-acct-google-btn" style="display:flex;justify-content:center;min-height:44px"></div>' +
      (cid ? "" : '<p style="font-size:12px;color:#888;margin-top:8px">Google Sign-In will be available soon.</p>');
    document.body.appendChild(pop);
    positionPopover(pop, anchor);
    setTimeout(function () {
      document.addEventListener("click", onDocClick, true);
    }, 0);

    if (!cid || typeof google === "undefined") return;
    var tryRender = function (attemptsLeft) {
      try {
        google.accounts.id.initialize({ client_id: cid, callback: handleCredential });
        google.accounts.id.renderButton(document.getElementById("ss-acct-google-btn"), {
          theme: "outline", size: "large", text: "signin_with", width: 220,
        });
      } catch (e) {
        if (attemptsLeft > 0) setTimeout(function () { tryRender(attemptsLeft - 1); }, 300);
      }
    };
    tryRender(10);
  }

  function openAccountPopover(anchor, user) {
    var pop = document.createElement("div");
    pop.id = "ss-acct-pop";
    pop.style.cssText =
      "position:absolute;z-index:9998;padding:12px;background:#fff;" +
      "border-radius:14px;box-shadow:0 14px 34px rgba(120,70,30,.18);min-width:200px";
    pop.innerHTML =
      '<p style="font-size:12px;color:#888;margin:0 0 8px;word-break:break-all">' + user.email + "</p>" +
      '<button type="button" id="ss-acct-signout" class="btn btn-ghost btn-sm" style="width:100%;justify-content:center">Sign out</button>';
    document.body.appendChild(pop);
    positionPopover(pop, anchor);
    setTimeout(function () {
      document.addEventListener("click", onDocClick, true);
    }, 0);

    document.getElementById("ss-acct-signout").addEventListener("click", function () {
      try { localStorage.removeItem("ss_user"); } catch (_) {}
      closePopover();
      renderAll();
      try { window.dispatchEvent(new CustomEvent("ss-signed-out")); } catch (_) {}
    });
  }

  function renderSignedOut(host) {
    host.innerHTML =
      '<button type="button" class="ss-acct-pill btn btn-ghost btn-sm" ' +
      'style="border:1.5px solid var(--line)">Sign in</button>';
    host.firstElementChild.addEventListener("click", function (e) {
      e.stopPropagation();
      if (document.getElementById("ss-acct-pop")) { closePopover(); return; }
      openSignInPopover(this);
    });
  }

  function renderSignedIn(host, user) {
    host.innerHTML =
      '<div class="ss-acct-pill" style="display:flex;align-items:center;gap:8px;cursor:pointer;' +
      'padding:4px 10px 4px 4px;border-radius:999px;border:1.5px solid var(--line)">' +
      (user.picture
        ? '<img src="' + user.picture + '" alt="" style="width:28px;height:28px;border-radius:50%;object-fit:cover">'
        : '<span style="width:28px;height:28px;border-radius:50%;background:var(--leaf);color:#fff;' +
          'display:flex;align-items:center;justify-content:center;font-family:Poppins;font-size:13px;' +
          'font-weight:700">' + initials(user.name) + "</span>") +
      '<span style="font-size:13.5px;font-weight:600;max-width:150px;overflow:hidden;' +
      'text-overflow:ellipsis;white-space:nowrap">' + (user.name || user.email) + "</span>" +
      "</div>";
    host.firstElementChild.addEventListener("click", function (e) {
      e.stopPropagation();
      if (document.getElementById("ss-acct-pop")) { closePopover(); return; }
      openAccountPopover(this, user);
    });
  }

  function renderInto(container, hostId, mobile) {
    if (!container) return;
    var host = document.getElementById(hostId);
    if (!host) {
      host = document.createElement("div");
      host.id = hostId;
      host.style.position = "relative";
      if (mobile) {
        host.style.display = "flex";
        host.style.justifyContent = "center";
        host.style.margin = "4px 0 10px";
      }
      container.insertBefore(host, container.firstChild);
    }
    var user = getUser();
    if (user) renderSignedIn(host, user);
    else renderSignedOut(host);
  }

  function renderAll() {
    renderInto(document.querySelector(".nav-cta"), "ss-acct-slot", false);
    var mobileCta = document.querySelector(".nav-links .mobile-cta");
    if (mobileCta) renderInto(mobileCta, "ss-acct-slot-m", true);
  }

  function watchMobileMenu() {
    var navLinks = document.querySelector(".nav-links");
    if (!navLinks) return;
    var observer = new MutationObserver(function () {
      if (document.querySelector(".nav-links .mobile-cta")) renderAll();
    });
    observer.observe(navLinks, { childList: true });
  }

  function boot() {
    renderAll();
    watchMobileMenu();
    window.addEventListener("ss-signed-in", renderAll);
    window.addEventListener("ss-signed-out", renderAll);
    window.addEventListener("storage", function (e) {
      if (e.key === "ss_user") renderAll();
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
