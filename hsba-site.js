/*
  HSBA site script

  Loaded on every page of hsba.org. The file is kept in this repository so the people who run
  the site can see the custom code that runs on it. The parts it hides are in hsba-site.css,
  which the page loads with its own tag.

  What it does:
  - Hides the account status label ("Active Member") and its dot in the header, the label in
    the account menu, and the label on the My Account card. The label shows the state of the
    website account, not the attorney's membership status.
  - My Account sidebar (desktop and mobile menu): hides "My Memberships & Subscriptions".
  - My Account card, "Account Snapshot": hides "Member Number" (the website's own account
    number, not the JD number) and "Account Credit". Shows "JD Number" and "Membership Status".

  Where the data comes from:
  - Membership Status: the member's primary membership plan, from the traits the page gives
    analytics.identify(...) for the signed-in member. The page queues that call before the
    analytics library loads, so the queued call is read first; then analytics.user().traits().
    This also works when a browser blocks the analytics library.
    The traits are read when this file runs, and again when the page is ready. If they cannot
    be read then (the library is starting), the script tries again for up to 10 seconds.
  - JD Number: the "JD Number" field on Account Settings > Personal Information. On that page it
    is read from the page's own data when it is there. Otherwise it is read once from that page
    (one GET) and kept for the browser tab (sessionStorage).

  Mailing address (My Account):
  - Contact Information has the question "Preferred mailing address is" (four answers). The
    website's own Home / Work mailing choice is also a field on that page, hidden by
    hsba-site.css. When the member clicks "My residential address" or "My business address",
    this script sets the hidden field to Home or Work. It is saved with "Save All". The other
    two answers do not change it.
  - Communication Preferences: the Home / Work choice is hidden by hsba-site.css (its value is
    kept). This script adds a line with a link to Contact Information.
  - Email list page (/my-account/communication-preferences): the page title and the headings
    show the name of the page's link in the account menu, not "Communication Preferences".

  Login window (no offer to create an account):
  - "Enter your email to sign in or create an account" becomes "Enter your email to sign in".
  - When the email has no account, the line 'Click "create account" to create a new account, or
    try another email if you have an existing account.' is hidden, and the "Create Account"
    button is hidden by hsba-site.css. The Enter key does not create an account. When the
    person changes the email, the "Submit" button shows again.

  On / off for a test, in one browser tab only (other people are not affected):
    https://hsba.org/?custom-code=off   this script and hsba-site.css do nothing
    https://hsba.org/?custom-code=on    both work again
  "off" stays while the person goes to other pages in that tab, and ends when the tab closes. A
  label at the bottom of the page shows it. While it is off, do not save Contact Information: the
  Home / Work mailing choice is then not set from "Preferred mailing address is".

  If anything here fails, the page shows as it does without this script, except for the parts
  hidden by hsba-site.css. (If this script does not run, the card's Account Snapshot list
  stays hidden.)
*/
(function () {
  if (window.__hsbaSite) return;
  window.__hsbaSite = true;

  // On / off switch (see the top of this file).
  function isSwitchedOff() {
    var KEY = 'hsbaCustomCodeOff';
    var url = new URL(location.href);
    var choice = url.searchParams.get('custom-code');
    var off = choice === 'off';
    try {
      if (off) sessionStorage.setItem(KEY, '1');
      else if (choice === 'on') sessionStorage.removeItem(KEY);
      else off = sessionStorage.getItem(KEY) === '1';
    } catch (error) {} // storage blocked: the choice is for this page only
    if (choice === 'off' || choice === 'on') {
      // Take the switch out of the address, so that a copied link does not carry it.
      url.searchParams.delete('custom-code');
      try {
        history.replaceState(history.state, '', url.pathname + url.search + url.hash);
      } catch (error) {}
    }
    return off;
  }

  function showOffLabel() {
    var label = document.createElement('div');
    label.id = 'hsba-custom-code-off';
    label.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:2147483647;padding:6px 10px;border-radius:6px;background:#7a1f1f;color:#fff;font:600 13px/1.4 sans-serif';
    var text = 'Custom code: OFF. ';
    // Contact Information: this script also sets the hidden Home / Work mailing value there.
    if (location.pathname.indexOf('/my-account/pages/contact-information') === 0) text += 'Do not save this page. ';
    label.appendChild(document.createTextNode(text));
    var link = document.createElement('a');
    var url = new URL(location.href);
    url.searchParams.set('custom-code', 'on');
    link.href = url.href;
    link.textContent = 'Turn on';
    link.style.cssText = 'color:#fff;text-decoration:underline';
    label.appendChild(link);
    document.body.appendChild(label);
  }

  var switchedOff = false;
  try {
    switchedOff = isSwitchedOff();
  } catch (error) {}
  // The Back button can show a kept copy of a page from before the switch was changed.
  window.addEventListener('pageshow', function (event) {
    try {
      if (event.persisted && (sessionStorage.getItem('hsbaCustomCodeOff') === '1') !== switchedOff) location.reload();
    } catch (error) {}
  });
  if (switchedOff) {
    var sheets = document.querySelectorAll('link[rel="stylesheet"][href*="hsba-site.css"]');
    for (var n = 0; n < sheets.length; n++) sheets[n].disabled = true;
    if (document.body) showOffLabel();
    else document.addEventListener('DOMContentLoaded', showOffLabel);
    return;
  }

  var SETTINGS = {
    JD_FIELD_ID: '1d5ca75a-fb83-44a1-855d-0376b703be36', // "JD Number" custom field
    JD_PAGE: '/my-account/pages/personal-information',
    JD_LABEL: 'JD Number',
    STATUS_LABEL: 'Membership Status',
    HIDDEN_SNAPSHOT_LINES: ['Member Number', 'Account Credit'], // card lines, by the text before ":"
    STORAGE_KEY: 'hsbaSiteJdNumber', // sessionStorage key: {user, jdNumber}
    // Mailing address. The two answers of "Preferred mailing address is" that have a Home / Work
    // equal, and the hidden "Preferred Mailing Address" field on the Contact Information form.
    MAILING_ANSWERS: {
      '1f1de1d0-0429-6e3a-bb76-7ef99946f0df': 'home', // My residential address
      '1f1de1cf-38ef-66f2-9700-fe1367bc38e0': 'work' // My business address
    },
    MAILING_FIELD: 'customFormData.542faa9b-a95a-49fe-a304-c3673c07e37a',
    CONTACT_PAGE: '/my-account/pages/contact-information',
    // Login window: the words that offer a new account.
    LOGIN_CREATE_LINE: /or create an account/i, // second line of "Enter your email to sign in / or create an account"
    LOGIN_CREATE_HINT: /click "?create account"?/i // 'Click "create account" to create a new account, or try another email ...'
  };

  function cleanText(text) {
    return String(text || '').replace(/\s+/g, ' ').trim();
  }

  // The member's traits: the queued identify call, else the loaded library.
  function memberTraits() {
    var analytics = window.analytics;
    if (Array.isArray(analytics)) {
      for (var index = 0; index < analytics.length; index++) {
        var queuedCall = Array.prototype.slice.call(analytics[index] || []);
        if (queuedCall[0] === 'identify') {
          var traits = queuedCall.slice(1).filter(function (argument) {
            return argument && typeof argument === 'object';
          })[0];
          if (traits) return traits;
        }
      }
    }
    try {
      if (analytics && typeof analytics.user === 'function') return analytics.user().traits() || null;
    } catch (error) {}
    return null;
  }

  // The JD number from a page's Livewire data (the HTML as sent), or '' if not there.
  function jdNumberFrom(page) {
    var components = page.querySelectorAll('[wire\\:initial-data]');
    for (var index = 0; index < components.length; index++) {
      try {
        var data = JSON.parse(components[index].getAttribute('wire:initial-data')).serverMemo.data;
        var value = data && data.customFormData && data.customFormData[SETTINGS.JD_FIELD_ID];
        if (value != null) return cleanText(value);
      } catch (error) {}
    }
    return '';
  }

  // The JD number on this page. Once Livewire has started, it removes the data from the HTML,
  // so its running components are read as well.
  function jdNumberOnThisPage() {
    var fromHtml = jdNumberFrom(document);
    if (fromHtml) return fromHtml;
    try {
      var components = window.Livewire && typeof window.Livewire.all === 'function' ? window.Livewire.all() : [];
      for (var index = 0; index < components.length; index++) {
        var value = components[index].get('customFormData.' + SETTINGS.JD_FIELD_ID);
        if (value != null && cleanText(value)) return cleanText(value);
      }
    } catch (error) {}
    return '';
  }

  function storedJdNumber(userId) {
    try {
      var saved = JSON.parse(sessionStorage.getItem(SETTINGS.STORAGE_KEY) || 'null');
      return saved && saved.user === userId ? saved.jdNumber : null;
    } catch (error) {
      return null;
    }
  }

  function storeJdNumber(userId, jdNumber) {
    try {
      sessionStorage.setItem(SETTINGS.STORAGE_KEY, JSON.stringify({ user: userId, jdNumber: jdNumber }));
    } catch (error) {}
  }

  function getJdNumber(userId, done) {
    var onThisPage = jdNumberOnThisPage();
    if (onThisPage) {
      storeJdNumber(userId, onThisPage);
      return done(onThisPage);
    }
    var stored = storedJdNumber(userId);
    if (stored !== null) return done(stored);
    fetch(SETTINGS.JD_PAGE, { credentials: 'same-origin' })
      .then(function (response) {
        return response.ok ? response.text() : '';
      })
      .then(function (html) {
        if (!html) return done(''); // not kept, so the next page tries again
        var jdNumber = jdNumberFrom(new DOMParser().parseFromString(html, 'text/html'));
        storeJdNumber(userId, jdNumber);
        done(jdNumber);
      })
      .catch(function () {
        done('');
      });
  }

  // The card's Account Snapshot.
  function updateSnapshot(traits) {
    var heading = Array.prototype.filter.call(document.querySelectorAll('.card h6'), function (element) {
      return /account snapshot/i.test(element.textContent);
    })[0];
    var list = heading && heading.parentElement.querySelector('ul');
    if (!list || list.getAttribute('data-hsba')) return;
    list.setAttribute('data-hsba', '1');

    Array.prototype.forEach.call(list.children, function (item) {
      var lineName = cleanText(item.textContent).split(':')[0];
      if (SETTINGS.HIDDEN_SNAPSHOT_LINES.indexOf(lineName) >= 0) item.style.display = 'none';
    });

    function addLine(label, value) {
      var item = document.createElement('li');
      item.appendChild(document.createTextNode(label + ': '));
      var valueElement = document.createElement('span');
      valueElement.className = 'font-semibold';
      valueElement.textContent = value;
      item.appendChild(valueElement);
      list.appendChild(item);
      return valueElement;
    }

    if (!traits) return; // no member data: only the hidden lines
    var membershipStatus = cleanText(traits.primary_membership_plan);
    var jdValue = addLine(SETTINGS.JD_LABEL, '…');
    if (membershipStatus) addLine(SETTINGS.STATUS_LABEL, membershipStatus);

    getJdNumber(String(traits.uuid || traits.id || ''), function (jdNumber) {
      if (jdNumber) jdValue.textContent = jdNumber;
      else jdValue.parentElement.style.display = 'none';
    });
  }

  // The traits as they are when this file runs. In <head>, that is before the analytics library
  // has loaded and taken the queued call away.
  var earlyTraits = memberTraits();
  var tries = 0;

  function hasData(traits) {
    return !!traits && Object.keys(traits).length > 0;
  }

  // While the analytics library starts, there is a short time when the queued call is gone and
  // the library is not ready, so the traits cannot be read. Then: try again (every 250 ms, for
  // 10 seconds at most) before the list is shown without the member's lines.
  function run() {
    if (!document.querySelector('aside .card h6')) return; // guests have no card
    var traits = hasData(earlyTraits) ? earlyTraits : memberTraits();
    if (!hasData(traits) && tries++ < 40) return setTimeout(run, 250);
    updateSnapshot(hasData(traits) ? traits : null);
  }

  // Contact Information: a click on "My residential address" or "My business address" sets the
  // hidden Home / Work field of the same form. The value goes to the server with the form's
  // next request. A form without that field (the renewal form) is not changed.
  document.addEventListener(
    'change',
    function (event) {
      try {
        var input = event.target;
        if (!input || input.type !== 'radio' || !input.checked) return;
        if (!Object.prototype.hasOwnProperty.call(SETTINGS.MAILING_ANSWERS, input.value)) return;
        var value = SETTINGS.MAILING_ANSWERS[input.value];
        var root = input.closest && input.closest('[wire\\:id]');
        if (!root || !window.Livewire || !window.Livewire.find) return;
        var form = window.Livewire.find(root.getAttribute('wire:id'));
        if (!form) return;
        if (form.get(SETTINGS.MAILING_FIELD) === undefined) return;
        form.set(SETTINGS.MAILING_FIELD, value, true);
      } catch (error) {}
    },
    true
  );

  // Communication Preferences: a line with a link, where the Home / Work choice was.
  function addMailingNote() {
    var radio = document.querySelector('input[name="preferred_mailing_address"]');
    var rows = radio && radio.closest('.form-rows');
    if (!rows || rows.querySelector('[data-hsba-mailing]')) return;
    // Also hidden here, for a browser that does not know the rules in hsba-site.css.
    var label = rows.querySelector(':scope > span');
    var choices = radio.closest('.form-rows > div');
    if (label) label.style.display = 'none';
    if (choices) choices.style.display = 'none';
    var note = document.createElement('p');
    note.className = 'markup-body-md';
    note.setAttribute('data-hsba-mailing', '');
    note.appendChild(document.createTextNode('To change your preferred mailing address, go to '));
    var link = document.createElement('a');
    link.href = SETTINGS.CONTACT_PAGE;
    link.textContent = 'Contact Information';
    link.style.textDecoration = 'underline';
    note.appendChild(link);
    note.appendChild(document.createTextNode('.'));
    rows.insertBefore(note, rows.firstChild);
  }

  // Login window: no offer to create an account. The window draws its parts again when it
  // opens and when the website has looked up the email, so this runs after each page change.
  function updateLoginWindow() {
    var lock = document.querySelector('.auth0-lock');
    if (!lock) return;
    // "Enter your email to sign in<br>or create an account": the second line is emptied. The
    // nodes stay, because the window owns them.
    var prompt = lock.querySelector('.auth0-lock-form p > span');
    if (prompt && SETTINGS.LOGIN_CREATE_LINE.test(prompt.textContent)) {
      Array.prototype.forEach.call(prompt.childNodes, function (node) {
        if (node.nodeType === 1 && node.tagName === 'BR') node.style.display = 'none';
        else if (node.nodeType === 3 && SETTINGS.LOGIN_CREATE_LINE.test(node.nodeValue)) node.nodeValue = '';
      });
    }
    // "There is no account attached to: ...": the line that tells the person to click
    // "create account" is hidden. The other lines stay.
    Array.prototype.forEach.call(lock.querySelectorAll('.auth0-no-user-message p'), function (line) {
      if (SETTINGS.LOGIN_CREATE_HINT.test(line.textContent)) line.style.display = 'none';
    });
  }

  // The "Create Account" button is hidden by hsba-site.css. The Enter key must not do what the
  // hidden button did. The "Submit" button (the same button, without this class) is not changed.
  function stopCreateAccount(event) {
    try {
      var target = event.target;
      if (!target || !target.closest) return;
      var form = target.closest('.auth0-lock-widget');
      if (!form || !form.querySelector('.auth0-lock-submit.confirm-account')) return;
      if (event.type === 'click' && !target.closest('.auth0-lock-submit.confirm-account')) return;
      event.preventDefault();
      event.stopPropagation();
    } catch (error) {}
  }
  document.addEventListener('submit', stopCreateAccount, true);
  document.addEventListener('click', stopCreateAccount, true);

  // Email list page (My Account, address /my-account/communication-preferences). The website
  // always writes "Communication Preferences" in the page title and the two headings. This puts
  // the name of the page's link in the account menu there (the "Navigation Name" in the User
  // Account Settings), hides the heading above the lists, and changes the line below it.
  function renameEmailPage() {
    if (location.pathname.replace(/\/$/, '') !== '/my-account/communication-preferences') return;
    var OLD = 'Communication Preferences';
    var name = '';
    var links = document.querySelectorAll('a[href$="/my-account/communication-preferences"]');
    for (var i = 0; i < links.length && !name; i++) name = links[i].textContent.replace(/\s+/g, ' ').trim();
    if (!name || name === OLD) return;
    if (document.title.indexOf(OLD) !== -1) document.title = document.title.replace(OLD, name);
    var heads = document.querySelectorAll('h3');
    for (var j = 0; j < heads.length; j++) {
      var text = heads[j].textContent.replace(/\s+/g, ' ').trim();
      if (text !== OLD && text !== 'Account Settings / ' + OLD) continue;
      var walker = document.createTreeWalker(heads[j], NodeFilter.SHOW_TEXT);
      for (var node = walker.nextNode(); node; node = walker.nextNode()) {
        if (node.nodeValue.indexOf(OLD) !== -1) node.nodeValue = node.nodeValue.replace(OLD, name);
      }
    }
    var form = document.getElementById('form');
    var inner = form && form.querySelector('h4');
    if (inner && inner.textContent.trim() === 'Email ' + OLD) {
      inner.style.display = 'none';
      var line = inner.nextElementSibling && inner.nextElementSibling.querySelector('p');
      if (line) line.textContent = 'Click Subscribe or Unsubscribe for each email list, then click Save All.';
    }
  }

  function watchLoginWindow() {
    if (!window.MutationObserver || !document.body) return;
    new MutationObserver(function () {
      try {
        updateLoginWindow();
      } catch (error) {}
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
    updateLoginWindow();
  }

  function start() {
    try {
      addMailingNote();
    } catch (error) {}
    try {
      renameEmailPage();
    } catch (error) {}
    try {
      watchLoginWindow();
    } catch (error) {}
    run();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
