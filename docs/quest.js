"use strict";

const byId = id => document.getElementById(id);
const chapters = ["sky", "archive", "rescue"];
const cards = [...document.querySelectorAll(".card")];
const dialog = document.querySelector("dialog");
const task = byId("task");
const feedback = byId("feedback");
const key = "mkt-signal-quest-v1";
let current;
let won = new Set();

function storageUnavailable() {
  byId("memory").textContent = "Progress lasts until you leave this page.";
}
try {
  const saved = JSON.parse(localStorage.getItem(key) || "[]");
  won = new Set(chapters.filter(id => Array.isArray(saved) && saved.includes(id)));
} catch {
  storageUnavailable();
}

function updateProgress() {
  cards.forEach((card, index) => {
    const complete = won.has(chapters[index]);
    card.classList.toggle("done", complete);
    document.querySelectorAll(".seals i")[index].classList.toggle("won", complete);
    const badge = card.querySelector(".tag");
    badge.dataset.label ||= badge.textContent;
    badge.textContent = complete ? "✓ SEAL EARNED" : badge.dataset.label;
  });
  byId("progress").textContent = won.size + " / 3 seals";
  byId("finish").hidden = won.size < 3;
  byId("endingLabel").textContent = won.size < 3 ? "Epilogue locked" : "The last stop is open.";
  byId("reset").hidden = !won.size;
}
function save() {
  try {
    localStorage.setItem(key, JSON.stringify([...won]));
  } catch {
    storageUnavailable();
  }
  updateProgress();
}
function complete(message) {
  won.add(current);
  save();
  feedback.className = "win";
  feedback.textContent = "Seal earned! " + message;
  task.querySelectorAll("button").forEach(b => b.disabled = true);
  const next = chapters.find(id => !won.has(id));
  const link = byId("next");
  link.textContent = next ? "Next chapter →" : "Read the epilogue →";
  link.href = "#" + (next || "ending");
  link.hidden = false;
  byId("retry").textContent = "Replay";
  link.focus({preventScroll:true});
  link.scrollIntoView({block:"nearest"});
}
function note(text, style = "") {
  const p = document.createElement("p");
  p.textContent = text;
  p.className = "data " + style;
  task.append(p);
  return p;
}
function option(text, onChoose) {
  const button = document.createElement("button");
  button.textContent = text;
  button.onclick = () => onChoose(button);
  task.append(button);
  return button;
}

function route() {
  byId("prompt").textContent = "Reach V85 in 12 ms or less. You must pass through drone U2. Add the link times and watch for a blocked light beam.";
  const links = {
    V64: [["U2",5,"radio"],["V41",2,"light"],["V85",8,"radio"]],
    U2: [["V83",2,"light blocked"],["V41",4,"light"],["V85",9,"radio"]],
    V41: [["V85",3,"light"]]
  };
  const path = ["V64"];
  let elapsed = 0;
  function render() {
    task.replaceChildren();
    const from = path.at(-1);
    note(path.join(" → ") + "  ·  " + elapsed + " ms", "path");
    for (const [destination, cost, type] of links[from]) {
      option(destination + "   ·   +" + cost + " ms   /   " + type, button => {
        if (destination === "V83") {
          button.disabled = true;
          feedback.textContent = "A truck is blocking the beam. Pick a visible car or switch to radio.";
          return;
        }
        path.push(destination);
        elapsed += cost;
        feedback.textContent = "";
        if (destination !== "V85") {
          render();
          task.querySelector("button").focus();
          return;
        }
        task.replaceChildren();
        note(path.join(" → ") + "  ·  " + elapsed + " ms", "path");
        if (!path.includes("U2")) {
          feedback.textContent = "Fast, but the message skipped U2. Try again via the drone.";
        } else if (elapsed > 12) {
          feedback.textContent = "Missed by " + (elapsed - 12) + " ms. Two short light hops can beat one long radio hop.";
        } else {
          complete("Right on the deadline. Kiri used radio to reach U2, then light for both remaining hops.");
          return;
        }
        byId("retry").focus();
      });
    }
  }
  render();
}

function evidence() {
  byId("prompt").textContent = "Kiri’s report says the detour delivered 20 more packets than the original path. Select the two records that prove it.";
  const records = [
    "A  ·  Detour — 90 packets received",
    "B  ·  Original path — 70% predicted delivery",
    "C  ·  Original path — 70 packets received",
    "D  ·  Detour — 110 packets sent"
  ];
  const chosen = new Set();
  records.forEach((record, index) => {
    const b = option(record, button => {
      if (chosen.has(index)) chosen.delete(index);
      else if (chosen.size < 2) chosen.add(index);
      else {
        feedback.textContent = "Deselect a record to replace it.";
        return;
      }
      button.setAttribute("aria-pressed", String(chosen.has(index)));
      button.classList.toggle("chosen", chosen.has(index));
      if (chosen.size !== 2) feedback.textContent = "Choose one more record.";
      else if (chosen.has(0) && chosen.has(2)) {
        task.querySelectorAll(".chosen").forEach(el => el.className = "correct");
        complete("90 − 70 = 20. Both records count actual arrivals. Now the report has its sources.");
      } else {
        feedback.textContent = "Look for received packets on both routes. Tap a selected record to swap it.";
      }
    });
    b.setAttribute("aria-pressed","false");
  });
}

function dispatch() {
  byId("prompt").textContent = "The messages arrived out of order. Tap the three distinct events in time order. Ignore the duplicate event ID.";
  const log = [
    ["R8","22:13","On the way"],
    ["R9","22:17","Arrived"],
    ["R7","22:11","Assigned"],
    ["R8","22:13","On the way"]
  ];
  const sequence = [...new Set(log.slice().sort((a,b) => a[1].localeCompare(b[1])).map(row => row[0]))];
  let index = 0;
  for (const [id,time,text] of log) {
    option(time + "   ·   " + id + "   /   " + text, button => {
      if (sequence.indexOf(id) < index) {
        feedback.textContent = "Already received " + id + ". Ignore this copy and pick the next event.";
      } else if (sequence[index] !== id) {
        feedback.textContent = "An earlier message is still waiting. Check the timestamps.";
      } else {
        index++;
        button.className = "correct";
        button.textContent = index + ".  " + button.textContent + "  ✓";
        button.disabled = true;
        feedback.textContent = index + " of 3 logged. What came next?";
        if (index === sequence.length) complete("R7 → R8 → R9. The timeline is back in order and the repeated message appeared only once.");
      }
    });
  }
}

function openChapter(id) {
  current = id;
  const ending = id === "ending";
  const index = chapters.indexOf(id);
  task.replaceChildren();
  byId("panel").classList.toggle("end", ending);
  byId("illustration").src = "art/" + (ending ? "rest" : id) + ".webp";
  byId("illustration").alt = ending ? "Kiri naps in a meadow full of blue flowers above a mountain town." : "";
  byId("chapter").textContent = ending ? "Epilogue   /   3 seals" : "Chapter 0" + (index + 1) + "   /   Signal Quest";
  byId("title").textContent = ending ? "Off the clock" : ["Sky Relay", "The Archive", "Night Shift"][index];
  feedback.className = "";
  feedback.textContent = "";
  byId("retry").textContent = "Try again";
  byId("retry").hidden = ending;
  byId("next").hidden = true;
  const source = byId("source");
  if (ending) {
    byId("prompt").textContent = "The last message arrives before dawn. Kiri folds the map, sets the book down in the grass and falls asleep halfway through a very important thought about breakfast.";
    source.textContent = "Back to the chapters";
    source.href = "#chapters";
    const link = byId("next");
    link.textContent = "Explore Sky Relay ↗";
    link.href = "https://mohit-kumar-thakur.github.io/intent-aware-hybrid-rf-vlc-routing/";
    link.hidden = false;
  } else {
    source.textContent = "View project ↗";
    source.href = cards[index].closest("article").lastElementChild.href;
    [route, evidence, dispatch][index]();
  }
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
  byId("title").focus({preventScroll:true});
}

function navigate() {
  const id = location.hash.slice(1);
  if (chapters.includes(id) || (id === "ending" && won.size === 3)) {
    openChapter(id);
  } else {
    if (dialog.open) dialog.close();
    if (id === "ending") location.replace("#chapters");
  }
}
function closeChapter() {
  dialog.close();
  history.replaceState(null, "", "#chapters");
  document.getElementById("chapters").scrollIntoView();
  cards[Math.max(chapters.indexOf(current),0)].focus({preventScroll:true});
}
dialog.addEventListener("cancel", e => {e.preventDefault(); closeChapter();});
dialog.querySelector(".close").onclick = closeChapter;
byId("retry").onclick = () => openChapter(current);
byId("reset").onclick = () => {
  if (confirm("Clear all three seals on this device?")) {
    won.clear();
    save();
  }
};
window.addEventListener("hashchange", navigate);
updateProgress();
navigate();

// The animated and illustrated covers have the same aspect ratio.
const switchCover = byId("switchCover");
const [motionCover, stillCover] = document.querySelectorAll(".cover img");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
function showCover(still) {
  motionCover.hidden = still;
  stillCover.hidden = !still;
  switchCover.textContent = still ? (reduced.matches ? "Title card" : "Play intro") : "Cover art";
}
switchCover.hidden = false;
switchCover.onclick = () => showCover(!motionCover.hidden);
reduced.addEventListener("change", () => showCover(reduced.matches));
showCover(reduced.matches);
