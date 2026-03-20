const HALFSTAFF_API_BASE = "https://halfstaff.org/wp-json/halfstaff/v1/widget";
const IP_LOCATION_URL = "https://ipapi.co/json/";
const REVERSE_GEOCODE_URL =
  "https://api.bigdatacloud.net/data/reverse-geocode-client";

const STATE_NAME_TO_CODE = {
  Alabama: "AL",
  Alaska: "AK",
  Arizona: "AZ",
  Arkansas: "AR",
  California: "CA",
  Colorado: "CO",
  Connecticut: "CT",
  Delaware: "DE",
  "District of Columbia": "DC",
  Florida: "FL",
  Georgia: "GA",
  Hawaii: "HI",
  Idaho: "ID",
  Illinois: "IL",
  Indiana: "IN",
  Iowa: "IA",
  Kansas: "KS",
  Kentucky: "KY",
  Louisiana: "LA",
  Maine: "ME",
  Maryland: "MD",
  Massachusetts: "MA",
  Michigan: "MI",
  Minnesota: "MN",
  Mississippi: "MS",
  Missouri: "MO",
  Montana: "MT",
  Nebraska: "NE",
  Nevada: "NV",
  "New Hampshire": "NH",
  "New Jersey": "NJ",
  "New Mexico": "NM",
  "New York": "NY",
  "North Carolina": "NC",
  "North Dakota": "ND",
  Ohio: "OH",
  Oklahoma: "OK",
  Oregon: "OR",
  Pennsylvania: "PA",
  "Rhode Island": "RI",
  "South Carolina": "SC",
  "South Dakota": "SD",
  Tennessee: "TN",
  Texas: "TX",
  Utah: "UT",
  Vermont: "VT",
  Virginia: "VA",
  Washington: "WA",
  "West Virginia": "WV",
  Wisconsin: "WI",
  Wyoming: "WY",
  "American Samoa": "AS",
  Guam: "GU",
  "Northern Mariana Islands": "MP",
  "Puerto Rico": "PR",
  "U.S. Virgin Islands": "VI",
};

const STATE_OPTIONS = [
  ["USA (nationwide)", "US"],
  ...Object.entries(STATE_NAME_TO_CODE)
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([name, code]) => [name, code]),
];

const appState = {
  scope: "local",
  stateCode: "KY",
  stateLabel: "Kentucky",
  year: new Date().getFullYear(),
  liveNotice: null,
  locationMode: "manual",
  selectedDateKey: dateKey(new Date()),
};

const els = {
  stateSelect: document.querySelector("#state-select"),
  yearSelect: document.querySelector("#year-select"),
  detectButton: document.querySelector("#detect-location"),
  liveNotice: document.querySelector("#live-notice"),
  statusScopeLabel: document.querySelector("#status-scope-label"),
  statusTitle: document.querySelector("#status-title"),
  statusDateLine: document.querySelector("#status-date-line"),
  statusSummary: document.querySelector("#status-summary"),
  detectedLocation: document.querySelector("#detected-location"),
  activeSource: document.querySelector("#active-source"),
  calendarGrid: document.querySelector("#calendar-grid"),
  calendarIntro: document.querySelector("#calendar-intro"),
  eventList: document.querySelector("#event-list"),
  eventListSubtitle: document.querySelector("#event-list-subtitle"),
  dayDetail: document.querySelector("#day-detail"),
  dayDetailTitle: document.querySelector("#day-detail-title"),
  dayDetailSummary: document.querySelector("#day-detail-summary"),
  dayDetailActions: document.querySelector("#day-detail-actions"),
  backToCalendar: document.querySelector("#back-to-calendar"),
  downloadIcs: document.querySelector("#download-ics"),
  downloadGoogleIcs: document.querySelector("#download-google-ics"),
  scopeButtons: document.querySelectorAll(".scope-pill"),
};

boot();

function boot() {
  fillStateOptions();
  fillYearOptions();
  attachEvents();
  updateScopeButtons();
  renderAll();
  detectLocationByIp();
}

function fillStateOptions() {
  els.stateSelect.innerHTML = "";
  for (const [label, code] of STATE_OPTIONS) {
    const option = document.createElement("option");
    option.value = code;
    option.textContent = label;
    if (code === appState.stateCode) {
      option.selected = true;
    }
    els.stateSelect.append(option);
  }
}

function fillYearOptions() {
  const currentYear = new Date().getFullYear();
  const years = [currentYear - 1, currentYear, currentYear + 1, currentYear + 2];
  els.yearSelect.innerHTML = "";
  for (const year of years) {
    const option = document.createElement("option");
    option.value = String(year);
    option.textContent = String(year);
    if (year === appState.year) {
      option.selected = true;
    }
    els.yearSelect.append(option);
  }
}

function attachEvents() {
  els.scopeButtons.forEach((button) => {
    button.addEventListener("click", () => {
      appState.scope = button.dataset.scope;
      updateScopeButtons();
      renderAll();
    });
  });

  els.stateSelect.addEventListener("change", (event) => {
    const code = event.target.value;
    const match = STATE_OPTIONS.find((entry) => entry[1] === code);
    appState.stateCode = code;
    appState.stateLabel = match ? match[0] : code;
    appState.locationMode = code === "US" ? "national" : "manual";
    if (code === "US") {
      appState.scope = "national";
      updateScopeButtons();
    }
    renderAll();
  });

  els.yearSelect.addEventListener("change", (event) => {
    appState.year = Number(event.target.value);
    appState.selectedDateKey = dateKey(new Date(appState.year, 0, 1));
    renderCalendar();
  });

  els.detectButton.addEventListener("click", detectLocationWithBrowser);
  els.backToCalendar.addEventListener("click", () => {
    els.calendarGrid.scrollIntoView({ behavior: "smooth", block: "start" });
  });

  els.downloadIcs.addEventListener("click", () => {
    downloadIcsFile(
      buildYearlyIcs(getCalendarEvents(appState.year)),
      `half-staff-${appState.year}.ics`
    );
  });

  els.downloadGoogleIcs.addEventListener("click", () => {
    downloadIcsFile(
      buildYearlyIcs(getCalendarEvents(appState.year)),
      `half-staff-google-${appState.year}.ics`
    );
  });
}

function updateScopeButtons() {
  els.scopeButtons.forEach((button) => {
    const active = button.dataset.scope === appState.scope;
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", String(active));
  });
}

function renderAll() {
  renderStatus();
  renderCalendar();
  fetchLiveNotice();
}

function renderStatus() {
  const today = new Date();
  const todayEvents = getEventsForDate(today, getCalendarEvents(today.getFullYear()));
  const hasLiveNotice = appState.liveNotice && appState.liveNotice.type !== "none";
  const scopeLabel =
    appState.scope === "national"
      ? "All USA"
      : `${appState.stateLabel || "Your location"}`;

  els.statusScopeLabel.textContent =
    appState.scope === "national" ? "All USA" : "Your location";
  els.statusDateLine.textContent = today.toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
  els.detectedLocation.textContent =
    appState.scope === "national"
      ? "Viewing nationwide federal guidance"
      : `Detected scope: ${scopeLabel}`;

  if (hasLiveNotice) {
    els.statusTitle.textContent = `Yes, an active half-staff notice is in effect for ${scopeLabel}.`;
    els.statusSummary.textContent = `${appState.liveNotice.title || "An active notice"} is being reported by the live feed. Use the link in the live notice card for the full order details and exact timing.`;
  } else if (todayEvents.length > 0) {
    els.statusTitle.textContent = `Yes, there is a recurring half-staff observance today in ${scopeLabel}.`;
    els.statusSummary.textContent = todayEvents
      .map((event) => `${event.title}: ${event.description}`)
      .join(" ");
  } else {
    els.statusTitle.textContent = `No recurring half-staff observance is scheduled today for ${scopeLabel}.`;
    els.statusSummary.textContent =
      "Temporary presidential or gubernatorial orders can still place flags at half-staff without much lead time, so check the live notice feed beside this card for active guidance.";
  }

  els.activeSource.textContent =
    "Source: recurring federal observances + HalfStaff live notice endpoint";
}

async function fetchLiveNotice() {
  els.liveNotice.innerHTML =
    '<p class="muted">Checking the active half-staff notice API...</p>';

  const url = new URL(HALFSTAFF_API_BASE);
  if (appState.scope === "local" && appState.stateCode !== "US") {
    url.searchParams.set("state", appState.stateCode);
  }

  try {
    const response = await fetch(url.toString());
    if (!response.ok) {
      throw new Error(`Request failed with ${response.status}`);
    }

    const data = await response.json();
    appState.liveNotice = data;
    renderStatus();
    renderLiveNotice(data);
  } catch (error) {
    appState.liveNotice = null;
    renderStatus();
    els.liveNotice.innerHTML = `
      <div class="notice-box warning">
        <strong>We could not load the live notice feed.</strong>
        <p class="muted">
          The recurring calendar still works, but today’s temporary half-staff orders may be missing until the network request succeeds.
        </p>
      </div>
    `;
  }
}

function renderLiveNotice(data) {
  if (!data || data.type === "none") {
    els.liveNotice.innerHTML = `
      <div class="notice-box">
        <strong>No active half-staff notice is currently being reported for this scope.</strong>
        <p class="muted">
          That means there is no live federal or state order in the feed right now. The yearly calendar below still shows the recurring national observances.
        </p>
      </div>
    `;
    return;
  }

  const link = data.link || "https://halfstaff.org/";
  els.liveNotice.innerHTML = `
    <div class="notice-box warning">
      <strong>${escapeHtml(data.title || "Active half-staff notice")}</strong>
      <p class="muted">
        The live feed is reporting an active ${escapeHtml(data.type || "half-staff")} notice for ${
          appState.scope === "national" ? "the United States" : escapeHtml(appState.stateLabel)
        }.
      </p>
      <a href="${link}" target="_blank" rel="noreferrer">Read official notice</a>
    </div>
  `;
}

function renderCalendar() {
  const events = getCalendarEvents(appState.year);
  const introLabel =
    appState.scope === "national"
      ? "You are viewing the nationwide recurring federal half-staff schedule."
      : `You are viewing the nationwide recurring federal half-staff schedule with a live check for ${appState.stateLabel}.`;
  els.calendarIntro.textContent = `${introLabel} State-specific temporary orders can be announced at any time, so use the live notice box above for current-day confirmation.`;
  els.eventListSubtitle.textContent =
    appState.scope === "national"
      ? `Export the ${appState.year} national schedule.`
      : `Export the ${appState.year} schedule and use the live notice feed for ${appState.stateLabel}-specific temporary orders.`;

  renderMonthCards(events);
  renderDayDetail(events);
  renderEventList(events);
}

function renderMonthCards(events) {
  els.calendarGrid.innerHTML = "";
  const todayKey = dateKey(new Date());

  for (let month = 0; month < 12; month += 1) {
    const card = document.createElement("section");
    card.className = "month-card";

    const title = document.createElement("h3");
    title.className = "month-title";
    title.textContent = new Date(appState.year, month, 1).toLocaleDateString(undefined, {
      month: "long",
    });
    card.append(title);

    const weekdayRow = document.createElement("div");
    weekdayRow.className = "weekday-row";
    for (const day of ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]) {
      const cell = document.createElement("span");
      cell.textContent = day;
      weekdayRow.append(cell);
    }
    card.append(weekdayRow);

    const daysGrid = document.createElement("div");
    daysGrid.className = "days-grid";
    const firstDay = new Date(appState.year, month, 1).getDay();
    const totalDays = new Date(appState.year, month + 1, 0).getDate();

    for (let index = 0; index < firstDay; index += 1) {
      const blank = document.createElement("div");
      blank.className = "day-cell blank";
      daysGrid.append(blank);
    }

    for (let day = 1; day <= totalDays; day += 1) {
      const cellDate = new Date(appState.year, month, day);
      const cellKey = dateKey(cellDate);
      const dayEvents = getEventsForDate(cellDate, events);
      const isSelected = cellKey === appState.selectedDateKey;
      const cell = document.createElement("button");
      cell.type = "button";
      cell.className = `day-cell${cellKey === todayKey ? " today" : ""}${isSelected ? " selected" : ""}`;
      cell.setAttribute("aria-pressed", String(isSelected));
      cell.addEventListener("click", () => {
        appState.selectedDateKey = cellKey;
        renderCalendar();
        els.dayDetail.scrollIntoView({ behavior: "smooth", block: "start" });
      });

      const dayNumber = document.createElement("span");
      dayNumber.className = "day-number";
      dayNumber.textContent = String(day);
      cell.append(dayNumber);

      const bullets = document.createElement("div");
      bullets.className = "bullet-row";

      if (dayEvents.length > 0) {
        const federalDot = document.createElement("i");
        federalDot.className = "dot dot-federal";
        federalDot.title = dayEvents.map((event) => event.title).join(", ");
        bullets.append(federalDot);
      }

      if (appState.scope === "local" && appState.stateCode !== "US" && dayEvents.length > 0) {
        const localDot = document.createElement("i");
        localDot.className = "dot dot-location";
        localDot.title = `${appState.stateLabel} live coverage applies to this day as well`;
        bullets.append(localDot);
      }

      if (cellKey === todayKey) {
        const todayDot = document.createElement("i");
        todayDot.className = "dot dot-today";
        todayDot.title = "Today";
        bullets.append(todayDot);
      }

      cell.append(bullets);
      cell.title = dayEvents.length
        ? dayEvents.map((event) => `${event.title}: ${event.description}`).join("\n")
        : cellDate.toLocaleDateString();
      daysGrid.append(cell);
    }

    card.append(daysGrid);
    els.calendarGrid.append(card);
  }
}

function renderDayDetail(events) {
  const selectedDate = parseDateKey(appState.selectedDateKey);
  const dayEvents = getEventsForDate(selectedDate, events);
  const formattedDate = selectedDate.toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });

  els.dayDetailActions.innerHTML = "";

  if (dayEvents.length === 0) {
    els.dayDetailTitle.textContent = `${formattedDate}`;
    els.dayDetailSummary.textContent =
      "There is no recurring federal half-staff observance on this date. A temporary presidential or gubernatorial order could still apply, so check the live status box above for current-day notices.";
    return;
  }

  const event = dayEvents[0];
  els.dayDetailTitle.textContent = `${formattedDate}: ${event.title}`;
  els.dayDetailSummary.textContent = `${event.description} ${
    appState.scope === "national"
      ? "This is part of the nationwide federal recurring schedule."
      : `This appears in the federal recurring schedule, and your ${appState.stateLabel} live feed is checked separately above for temporary state orders.`
  }`;

  const googleLink = document.createElement("a");
  googleLink.className = "mini-button";
  googleLink.href = buildGoogleCalendarUrl(event);
  googleLink.target = "_blank";
  googleLink.rel = "noreferrer";
  googleLink.textContent = "Add to Google";

  const appleLink = document.createElement("a");
  appleLink.className = "mini-button";
  appleLink.href = buildSingleEventIcsUrl(event);
  appleLink.download = `${slugify(event.title)}.ics`;
  appleLink.textContent = "Apple / Outlook";

  els.dayDetailActions.append(googleLink, appleLink);
}

function renderEventList(events) {
  els.eventList.innerHTML = "";

  for (const event of events) {
    const item = document.createElement("article");
    item.className = "event-item";

    const left = document.createElement("div");
    left.innerHTML = `
      <h4>${escapeHtml(event.title)}</h4>
      <p>${formatDateRange(event.start, event.end)}. ${escapeHtml(event.description)}</p>
    `;

    const actions = document.createElement("div");
    actions.className = "event-actions";

    const googleLink = document.createElement("a");
    googleLink.className = "mini-button";
    googleLink.href = buildGoogleCalendarUrl(event);
    googleLink.target = "_blank";
    googleLink.rel = "noreferrer";
    googleLink.textContent = "Add to Google";

    const appleLink = document.createElement("a");
    appleLink.className = "mini-button";
    appleLink.href = buildSingleEventIcsUrl(event);
    appleLink.download = slugify(event.title) + ".ics";
    appleLink.textContent = "Apple / Outlook";

    actions.append(googleLink, appleLink);
    item.append(left, actions);
    els.eventList.append(item);
  }
}

function getCalendarEvents(year) {
  const memorialDay = getLastWeekdayOfMonth(year, 4, 1);

  return [
    {
      title: "Peace Officers Memorial Day",
      start: new Date(year, 4, 15),
      end: new Date(year, 4, 15),
      description:
        "Federal observance honoring peace officers who died in the line of duty.",
    },
    {
      title: "Memorial Day",
      start: memorialDay,
      end: memorialDay,
      description:
        "The U.S. flag is traditionally flown at half-staff until noon on Memorial Day.",
    },
    {
      title: "Patriot Day",
      start: new Date(year, 8, 11),
      end: new Date(year, 8, 11),
      description:
        "Federal observance in remembrance of those killed on September 11, 2001.",
    },
    {
      title: "Pearl Harbor Remembrance Day",
      start: new Date(year, 11, 7),
      end: new Date(year, 11, 7),
      description:
        "Federal observance remembering those who died in the attack on Pearl Harbor.",
    },
  ];
}

function getEventsForDate(date, events) {
  return events.filter((event) => {
    const start = stripTime(event.start);
    const end = stripTime(event.end);
    const target = stripTime(date);
    return target >= start && target <= end;
  });
}

function getLastWeekdayOfMonth(year, monthIndex, weekday) {
  const lastDay = new Date(year, monthIndex + 1, 0);
  const offset = (lastDay.getDay() - weekday + 7) % 7;
  return new Date(year, monthIndex + 1, 0 - offset);
}

function stripTime(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function dateKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(
    date.getDate()
  ).padStart(2, "0")}`;
}

function parseDateKey(value) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}

async function detectLocationWithBrowser() {
  if (!navigator.geolocation) {
    detectLocationByIp();
    return;
  }

  els.detectedLocation.textContent = "Requesting browser location...";

  navigator.geolocation.getCurrentPosition(
    async (position) => {
      try {
        const url = new URL(REVERSE_GEOCODE_URL);
        url.searchParams.set("latitude", String(position.coords.latitude));
        url.searchParams.set("longitude", String(position.coords.longitude));
        url.searchParams.set("localityLanguage", "en");

        const response = await fetch(url.toString());
        if (!response.ok) {
          throw new Error("Reverse geocoding failed");
        }

        const data = await response.json();
        const principalSubdivision = data.principalSubdivision || data.localityInfo?.administrative?.[1]?.name;
        const code = STATE_NAME_TO_CODE[principalSubdivision];

        if (code) {
          setDetectedState(code, principalSubdivision, "browser");
          return;
        }
      } catch (error) {
        // Fall back to IP lookup below.
      }

      detectLocationByIp();
    },
    () => {
      detectLocationByIp();
    },
    { enableHighAccuracy: false, timeout: 10000, maximumAge: 600000 }
  );
}

async function detectLocationByIp() {
  try {
    const response = await fetch(IP_LOCATION_URL);
    if (!response.ok) {
      throw new Error("IP lookup failed");
    }

    const data = await response.json();
    const code = data.region_code || STATE_NAME_TO_CODE[data.region];
    const label = data.region || data.region_code || appState.stateLabel;

    if (code) {
      setDetectedState(code, label, "ip");
      return;
    }
  } catch (error) {
    els.detectedLocation.textContent =
      "Could not auto-detect your state. Pick one manually to get state-aware notices.";
  }
}

function setDetectedState(code, label, locationMode) {
  appState.stateCode = code;
  appState.stateLabel = label;
  appState.scope = "local";
  appState.locationMode = locationMode;
  els.stateSelect.value = code;
  updateScopeButtons();
  renderAll();
}

function buildYearlyIcs(events) {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Half-Staff Signal//EN",
    "CALSCALE:GREGORIAN",
    `X-WR-CALNAME:${escapeIcsText(`Half-Staff Schedule ${appState.year}`)}`,
    ...events.flatMap((event) => buildIcsEventLines(event)),
    "END:VCALENDAR",
  ];

  return new Blob([lines.join("\r\n")], {
    type: "text/calendar;charset=utf-8",
  });
}

function buildSingleEventIcsUrl(event) {
  const blob = new Blob(
    [
      [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//Half-Staff Signal//EN",
        "CALSCALE:GREGORIAN",
        ...buildIcsEventLines(event),
        "END:VCALENDAR",
      ].join("\r\n"),
    ],
    { type: "text/calendar;charset=utf-8" }
  );

  return URL.createObjectURL(blob);
}

function buildIcsEventLines(event) {
  const dtStamp = formatIcsDateTime(new Date());
  const start = formatIcsDate(event.start);
  const endExclusive = formatIcsDate(addDays(event.end, 1));

  return [
    "BEGIN:VEVENT",
    `UID:${slugify(event.title)}-${start}@halfstaffsignal`,
    `DTSTAMP:${dtStamp}`,
    `SUMMARY:${escapeIcsText(event.title)}`,
    `DESCRIPTION:${escapeIcsText(event.description)}`,
    `DTSTART;VALUE=DATE:${start}`,
    `DTEND;VALUE=DATE:${endExclusive}`,
    "END:VEVENT",
  ];
}

function buildGoogleCalendarUrl(event) {
  const url = new URL("https://calendar.google.com/calendar/render");
  url.searchParams.set("action", "TEMPLATE");
  url.searchParams.set("text", event.title);
  url.searchParams.set(
    "dates",
    `${formatIcsDate(event.start)}/${formatIcsDate(addDays(event.end, 1))}`
  );
  url.searchParams.set("details", event.description);
  return url.toString();
}

function downloadIcsFile(blob, fileName) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = fileName;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

function addDays(date, days) {
  const copy = new Date(date);
  copy.setDate(copy.getDate() + days);
  return copy;
}

function formatIcsDate(date) {
  return `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, "0")}${String(
    date.getDate()
  ).padStart(2, "0")}`;
}

function formatIcsDateTime(date) {
  return `${date.getUTCFullYear()}${String(date.getUTCMonth() + 1).padStart(2, "0")}${String(
    date.getUTCDate()
  ).padStart(2, "0")}T${String(date.getUTCHours()).padStart(2, "0")}${String(
    date.getUTCMinutes()
  ).padStart(2, "0")}${String(date.getUTCSeconds()).padStart(2, "0")}Z`;
}

function formatDateRange(start, end) {
  const startText = start.toLocaleDateString(undefined, {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
  const endText = end.toLocaleDateString(undefined, {
    month: "long",
    day: "numeric",
    year: "numeric",
  });

  return startText === endText ? startText : `${startText} to ${endText}`;
}

function escapeIcsText(value) {
  return String(value).replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\\;");
}

function slugify(value) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}
