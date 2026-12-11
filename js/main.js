/**
 * 67 Alsace innove — navigation, gallery and PDF request flow.
 * Submitted quote data and its generated PDF go only to the AWS mail endpoint.
 */
(function () {
  "use strict";

  const CONTACT_CONFIG = window.ALSACE_CONTACT_CONFIG || {};
  const API_URL = String(CONTACT_CONFIG.apiUrl || "").trim();
  const TURNSTILE_SITE_KEY = String(CONTACT_CONFIG.turnstileSiteKey || "").trim();
  const sendButton = document.getElementById("send-email");
  let turnstileWidgetId = null;
  let sending = false;
  const form = document.getElementById("devis-form");
  const errorNode = document.getElementById("form-error");
  const statusNode = document.getElementById("form-status");
  const menuButton = document.querySelector(".menu-button");
  const menu = document.getElementById("main-nav");
  const organizationField = document.getElementById("organisation-field");
  const organizationInput = document.getElementById("organisation");

  const yearNode = document.getElementById("copyright-year");
  if (yearNode) yearNode.textContent = new Date().getFullYear();

  // Mobile navigation: correct aria state and keyboard escape support.
  function closeMenu() {
    if (!menu || !menuButton) return;
    menu.classList.remove("is-open");
    menuButton.setAttribute("aria-expanded", "false");
    menuButton.setAttribute("aria-label", "Ouvrir la navigation");
    document.body.classList.remove("menu-open");
  }

  if (menuButton && menu) menuButton.addEventListener("click", () => {
    const shouldOpen = !menu.classList.contains("is-open");
    menu.classList.toggle("is-open", shouldOpen);
    menuButton.setAttribute("aria-expanded", String(shouldOpen));
    menuButton.setAttribute("aria-label", shouldOpen ? "Fermer la navigation" : "Ouvrir la navigation");
    document.body.classList.toggle("menu-open", shouldOpen);
  });

  if (menu) menu.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", closeMenu);
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeMenu();
  });

  document.addEventListener("click", (event) => {
    if (!menu || !menuButton) return;
    if (!menu.contains(event.target) && !menuButton.contains(event.target)) {
      closeMenu();
    }
  });

  window.addEventListener("resize", () => {
    if (window.innerWidth > 810 && menu && menuButton) closeMenu();
  });

  // Professional profile adapts the optional organization field.
  function updateProfile() {
    if (!form || !organizationField || !organizationInput) return;
    const selected = form.querySelector('input[name="profil"]:checked');
    if (!selected) return;
    const profile = selected.value;
    const professional = profile === "Agence immobilière" || profile === "Syndic de copropriété" || profile === "Autre professionnel";
    organizationField.classList.toggle("is-professional", professional);
    organizationInput.placeholder = professional ? "Nom de votre agence ou entreprise" : "";
  }

  if (form) {
    form.querySelectorAll('input[name="profil"]').forEach((radio) => {
      radio.addEventListener("change", updateProfile);
    });
    updateProfile();
  }

  document.querySelectorAll("[data-profile]").forEach((link) => {
    link.addEventListener("click", () => {
      const value = link.dataset.profile;
      if (!form) return;
      const target = Array.from(form.querySelectorAll('input[name="profil"]')).find(
        (radio) => radio.value === value
      );
      if (target) {
        target.checked = true;
        updateProfile();
      }
    });
  });

  // Service rows pre-check the appropriate category in the quote form.
  document.querySelectorAll("[data-pick-service]").forEach((button) => {
    button.addEventListener("click", () => {
      if (!form) {
        const service = button.dataset.pickService || "";
        const page = service === "Nettoyage de matelas" || service.startsWith("Nettoyage de ")
          ? "devis-matelas.html" : "devis-renovations.html";
        window.location.href = page + "?prestation=" + encodeURIComponent(service);
        return;
      }
      const selectedValue = button.dataset.pickService;
      const input = Array.from(form.querySelectorAll('input[name="prestation"]')).find(
        (checkbox) => checkbox.value === selectedValue
      );
      if (input) {
        input.checked = true;
        updateMattressFields();
        updateTextileFields();
        updateNuisibleFields();
        document.getElementById("services-fieldset").classList.remove("invalid");
        errorNode.textContent = "";
      }
      document.getElementById("devis").scrollIntoView({ behavior: "smooth", block: "start" });
      statusNode.textContent = selectedValue + " a été ajouté à votre demande.";
    });
  });

  // Mattress-specific fields appear only for requests containing that service.
  function resetGroupedFields(group) {
    if (!group) return;
    group.querySelectorAll("input, select").forEach((field) => {
      if (field.tagName === "SELECT") field.selectedIndex = 0;
      else field.value = "";
    });
  }

  function updateMattressFields() {
    const mattressFields = document.getElementById("mattress-fields");
    const selected = !!form.querySelector('input[name="prestation"][value="Nettoyage de matelas"]:checked');
    mattressFields.hidden = !selected;
    if (!selected) resetGroupedFields(mattressFields);
  }

  function updateTextileFields() {
    const textileFields = document.getElementById("textile-fields");
    const textileServices = [
      "Nettoyage de tapis",
      "Nettoyage de canapé",
      "Nettoyage de doudoune",
      "Nettoyage de textiles / tissus"
    ];
    const selected = textileServices.some((service) => !!form.querySelector(`input[name="prestation"][value="${service}"]:checked`));
    textileFields.hidden = !selected;
    if (!selected) resetGroupedFields(textileFields);
  }

  function updateNuisibleFields() {
    if (!form) return;
    const group = document.getElementById("nuisible-fields");
    if (!group) return;
    const checked = !!form.querySelector('input[name="prestation"][value="Demande liée aux nuisibles"]:checked');
    group.hidden = !checked;
    const serviceSelect = group.querySelector('select[name="nuisiblePrestation"]');
    if (serviceSelect) serviceSelect.disabled = !checked;
    if (!checked) resetGroupedFields(group);
  }

  if (form) {
    form.querySelectorAll('input[name="prestation"]').forEach((input) => {
      input.addEventListener("change", () => {
        updateMattressFields();
        updateTextileFields();
        updateNuisibleFields();
      });
    });
  }

  // Dedicated quote pages preselect a service; query parameters can override it.
  function applyLinkParameters() {
    const params = new URLSearchParams(window.location.search);
    const requestedService = params.get("prestation") || form.dataset.defaultPrestation || "";
    if (requestedService) {
      const match = Array.from(form.querySelectorAll('input[name="prestation"]'))
        .find((input) => input.value === requestedService);
      if (match) match.checked = true;
    }
    const requestedProfile = params.get("profil");
    if (requestedProfile) {
      const match = Array.from(form.querySelectorAll('input[name="profil"]'))
        .find((input) => input.value === requestedProfile);
      if (match) match.checked = true;
    }
    const mattressMap = {
      nombreMatelas: "nombreMatelas",
      formatMatelas: "formatMatelas",
      motifMatelas: "motifMatelas"
    };
    for (const [key, name] of Object.entries(mattressMap)) {
      const value = params.get(key);
      const control = form.elements.namedItem(name);
      if (value && control) {
        if (name === "nombreMatelas") {
          const amount = Number.parseInt(value, 10);
          if (Number.isInteger(amount) && amount >= 1 && amount <= 30) control.value = String(amount);
        } else if (Array.from(control.options).some((option) => option.value === value)) {
          control.value = value;
        }
      }
    }
    const pestService = params.get("nuisiblePrestation");
    if (pestService && form.elements.namedItem("nuisiblePrestation")) {
      const control = form.elements.namedItem("nuisiblePrestation");
      if (Array.from(control.options).some((option) => option.value === pestService)) {
        control.value = pestService;
      }
    }
    const pestType = params.get("nuisibleType");
    if (pestType && form.elements.namedItem("nuisibleType")) {
      const control = form.elements.namedItem("nuisibleType");
      if (Array.from(control.options).some((option) => option.value === pestType)) control.value = pestType;
    }
    const details = (params.get("description") || "").trim();
    if (details) form.querySelector('textarea[name="description"]').value = details.slice(0, 2200);
    // Do not reset service-specific fields on initial load after applying link parameters.
    document.getElementById("mattress-fields").hidden =
      !form.querySelector('input[name="prestation"][value="Nettoyage de matelas"]:checked');
    updateTextileFields();
    updateNuisibleFields();
    updateProfile();
  }
  if (form) applyLinkParameters();

  function asText(value) {
    return String(value == null ? "" : value).trim();
  }

  function readForm() {
    const fields = new FormData(form);
    return {
      profil: asText(fields.get("profil")),
      organisation: asText(fields.get("organisation")),
      prenom: asText(fields.get("prenom")),
      nom: asText(fields.get("nom")),
      telephone: asText(fields.get("telephone")),
      email: asText(fields.get("email")),
      adresse: asText(fields.get("adresse")),
      codePostal: asText(fields.get("codePostal")),
      commune: asText(fields.get("commune")),
      prestations: fields.getAll("prestation").map(asText),
      surface: asText(fields.get("surface")),
      delai: asText(fields.get("delai")),
      frequence: asText(fields.get("frequence")),
      visite: asText(fields.get("visite")),
      description: asText(fields.get("description")),
      disponibilites: asText(fields.get("disponibilites")),
      nombreMatelas: asText(fields.get("nombreMatelas")),
      formatMatelas: asText(fields.get("formatMatelas")),
      motifMatelas: asText(fields.get("motifMatelas")),
      accesMatelas: asText(fields.get("accesMatelas")),
      typeTextile: asText(fields.get("typeTextile")),
      quantiteTextile: asText(fields.get("quantiteTextile")),
      matiereTextile: asText(fields.get("matiereTextile")),
      besoinTextile: asText(fields.get("besoinTextile")),
      nuisiblePrestation: fields.getAll("prestation").includes("Demande liée aux nuisibles") ? asText(fields.get("nuisiblePrestation")) : "",
      nuisibleType: fields.getAll("prestation").includes("Demande liée aux nuisibles") ? asText(fields.get("nuisibleType")) : "",
      nuisibleZone: fields.getAll("prestation").includes("Demande liée aux nuisibles") ? asText(fields.get("nuisibleZone")) : "",
      nuisibleDepuis: fields.getAll("prestation").includes("Demande liée aux nuisibles") ? asText(fields.get("nuisibleDepuis")) : "",
      nuisibleIndices: fields.getAll("prestation").includes("Demande liée aux nuisibles") ? asText(fields.get("nuisibleIndices")) : ""
    };
  }

  function validateForm() {
    errorNode.textContent = "";
    statusNode.textContent = "";
    statusNode.classList.remove("is-success");
    document.getElementById("services-fieldset").classList.remove("invalid");

    if (!form.reportValidity()) {
      errorNode.textContent = "Merci de vérifier les champs signalés avant de continuer.";
      return null;
    }

    const data = readForm();
    if (data.prestations.length === 0) {
      document.getElementById("services-fieldset").classList.add("invalid");
      errorNode.textContent = "Choisissez au moins une prestation pour votre demande.";
      document.getElementById("services-fieldset").scrollIntoView({ behavior: "smooth", block: "center" });
      form.querySelector('input[name="prestation"]').focus({ preventScroll: true });
      return null;
    }

    if (!/^\+?[0-9\s().-]{8,25}$/.test(data.telephone)) {
      errorNode.textContent = "Vérifiez votre numéro de téléphone (chiffres, espaces et + autorisés).";
      form.querySelector('input[name="telephone"]').focus();
      return null;
    }

    // The 5-digit pattern is checked natively if the postcode has been filled.
    return data;
  }

  // A public sending endpoint is never callable without a verified anti-bot challenge.
  function loadHumanVerification() {
    const zone = document.getElementById("turnstile-container");
    if (!API_URL || !/^https:\/\//.test(API_URL) || !TURNSTILE_SITE_KEY) {
      statusNode.textContent = "L'envoi direct sera disponible après la configuration sécurisée du site par l'entreprise. Vous pouvez nous appeler entre-temps.";
      sendButton.disabled = true;
      return;
    }
    const script = document.createElement("script");
    script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    script.async = true;
    script.defer = true;
    script.onload = () => {
      if (!window.turnstile) {
        statusNode.textContent = "Le contrôle de sécurité ne répond pas. Actualisez la page ou appelez-nous.";
        return;
      }
      turnstileWidgetId = window.turnstile.render(zone, {
        sitekey: TURNSTILE_SITE_KEY,
        theme: "light",
        language: "fr"
      });
    };
    script.onerror = () => {
      statusNode.textContent = "Le contrôle de sécurité est inaccessible. Réessayez plus tard ou appelez-nous.";
    };
    document.head.appendChild(script);
  }

  // The PDF is generated in memory and uploaded as one attachment to the server.
  // No mandatory download or user-managed mail program.
  function pdfAsBase64(pdfBytes) {
    if (!(pdfBytes instanceof Uint8Array) || pdfBytes.byteLength < 200) {
      throw new Error("Le récapitulatif PDF n'a pas pu être créé.");
    }
    if (pdfBytes.byteLength > 200000) {
      throw new Error("Le document est trop volumineux. Raccourcissez la description.");
    }
    const parts = [];
    const size = 8192;
    for (let i = 0; i < pdfBytes.length; i += size) {
      parts.push(String.fromCharCode(...pdfBytes.subarray(i, i + size)));
    }
    return btoa(parts.join(""));
  }

  function resetChallenge() {
    if (turnstileWidgetId !== null && window.turnstile) {
      window.turnstile.reset(turnstileWidgetId);
    }
  }

  if (form) form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (sending) return;
    const data = validateForm();
    if (!data) return;
    if (!API_URL || !/^https:\/\//.test(API_URL) || !TURNSTILE_SITE_KEY) {
      errorNode.textContent = "Le service de demande de devis n'est pas encore activé. Contactez l'entreprise par téléphone.";
      return;
    }
    if (!window.turnstile || turnstileWidgetId === null) {
      errorNode.textContent = "Vérification de sécurité indisponible. Actualisez la page ou appelez-nous.";
      return;
    }
    const captchaToken = window.turnstile.getResponse(turnstileWidgetId);
    if (!captchaToken) {
      errorNode.textContent = "Veuillez compléter la vérification de sécurité avant l'envoi.";
      document.getElementById("turnstile-container").scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    let pdfBase64;
    try {
      pdfBase64 = pdfAsBase64(window.AlsacePdf.generate(data));
    } catch (error) {
      errorNode.textContent = "Le document PDF n'a pas pu être préparé. Veuillez réessayer.";
      console.error("Échec de création du PDF", error);
      return;
    }

    sending = true;
    sendButton.disabled = true;
    sendButton.textContent = "Envoi en cours…";
    statusNode.textContent = "Votre demande et son PDF sont en cours de transmission sécurisée.";
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 20000);
    try {
      const response = await fetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        signal: controller.signal,
        body: JSON.stringify({ data, pdfBase64, captchaToken, site_web: form.elements.site_web.value })
      });
      let result = {};
      try { result = await response.json(); } catch (_e) { /* network proxy error */ }
      if (!response.ok || result.ok !== true) {
        throw new Error("Le service d'envoi n'a pas accepté la demande.");
      }
      form.reset();
      updateProfile();
      updateMattressFields();
      updateTextileFields();
      updateNuisibleFields();
      document.getElementById("services-fieldset").classList.remove("invalid");
      statusNode.textContent = "Votre demande et son PDF ont été transmis au service d'envoi de 67 Alsace innove. L'entreprise pourra vous recontacter.";
      statusNode.classList.add("is-success");
      errorNode.textContent = "";
    } catch (error) {
      errorNode.textContent = error.name === "AbortError"
        ? "Délai de réponse dépassé : l'envoi est incertain. Contactez l'entreprise avant de renvoyer la demande."
        : "L'envoi n'a pas pu être confirmé. Votre formulaire est conservé : réessayez ou appelez l'entreprise.";
      statusNode.textContent = "";
      statusNode.classList.remove("is-success");
    } finally {
      window.clearTimeout(timeout);
      resetChallenge();
      sending = false;
      sendButton.disabled = false;
      sendButton.innerHTML = 'Envoyer ma demande avec le PDF <span aria-hidden="true">↗</span>';
    }
  });

  if (form) loadHumanVerification();

  // Photographs are drawn from the provided archive, sorted by visual quality.
  // Categories are user-selectable; no synthetic images or invented towns.
  const gallery = document.getElementById("realisation-gallery");
  const filters = document.querySelectorAll("[data-gallery-filter]");
  const galleryToggle = document.getElementById("gallery-toggle");
  const photos = Array.isArray(window.ALSACE_REALISATIONS) ? window.ALSACE_REALISATIONS : [];
  let activeFilter = "Tous";
  let showAll = false;

  function renderRealisations() {
    const matching = photos.filter((photo) => activeFilter === "Tous" || photo.categorie === activeFilter);
    const visible = showAll || activeFilter !== "Tous" ? matching : matching.slice(0, 6);
    const fragment = document.createDocumentFragment();
    for (const item of visible) {
      if (!item.image || !item.titre || !item.alt) continue;
      const card = document.createElement("article");
      card.className = "realisation-card";
      const image = document.createElement("img");
      image.src = item.image;
      image.alt = item.alt;
      image.loading = "lazy";
      image.decoding = "async";
      image.width = item.largeur || 1500;
      image.height = item.hauteur || 844;
      if (item.orientation === "portrait") card.classList.add("realisation-card-portrait");
      const body = document.createElement("div");
      body.className = "realisation-body";
      const label = document.createElement("small");
      label.textContent = item.categorie;
      const title = document.createElement("h3");
      title.textContent = item.titre;
      const description = document.createElement("p");
      description.textContent = item.description || "";
      const link = document.createElement("a");
      const categoryToHref = {
        "Rénovation": "Rénovation intérieure",
        "Finitions": "Peinture / papier peint",
        "Sols et carrelage": "Parquet / carrelage",
        "Agencement": "Agencement intérieur / extérieur"
      };
      link.href = "devis-renovations.html?prestation=" + encodeURIComponent(item.prestation || categoryToHref[item.categorie] || item.categorie);
      link.textContent = "Demander un devis →";
      link.className = "gallery-card-devis";
      link.dataset.galleryQuote = item.categorie;
      body.append(label, title, description, link);
      card.append(image, body);
      fragment.appendChild(card);
    }
    gallery.replaceChildren(fragment);
    galleryToggle.hidden = activeFilter !== "Tous" || matching.length <= 6;
    galleryToggle.textContent = showAll ? "Voir moins de photos" : "Voir toutes les photos (" + photos.length + ")";
    galleryToggle.setAttribute("aria-expanded", String(showAll));
  }

  if (gallery && form) gallery.addEventListener("click", (event) => {
    const link = event.target.closest("[data-gallery-quote]");
    if (!link) return;
    const categoryToService = {
      "Rénovation": "Rénovation intérieure",
      "Finitions": "Peinture / papier peint",
      "Sols et carrelage": "Parquet / carrelage",
      "Agencement": "Agencement intérieur / extérieur"
    };
    const value = categoryToService[link.dataset.galleryQuote];
    const checkbox = Array.from(form.querySelectorAll('input[name="prestation"]'))
      .find((input) => input.value === value);
    if (checkbox) checkbox.checked = true;
  });

  if (gallery) filters.forEach((button) => {
    button.addEventListener("click", () => {
      activeFilter = button.dataset.galleryFilter;
      filters.forEach((filter) => {
        const selected = filter === button;
        filter.classList.toggle("is-active", selected);
        filter.setAttribute("aria-pressed", String(selected));
      });
      if (gallery) renderRealisations();
    });
  });
  if (galleryToggle) galleryToggle.addEventListener("click", () => {
    showAll = !showAll;
    if (gallery) renderRealisations();
  });

  if (gallery) renderRealisations();
})();
