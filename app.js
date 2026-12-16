/* =========================================
   공통 도구
   ========================================= */

// 글 안의 <, > 같은 기호가 코드로 읽히지 않게 바꿔 줌
function esc(s) {
  return String(s ?? "").trim().replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[c]);
}

// 배경색이 밝으면 검은 글씨, 어두우면 흰 글씨
function inkOn(hex) {
  const n = parseInt(hex.replace("#", ""), 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.6 ? "#000" : "#fff";
}

// 대표 색을 밝고 선명하게 바꾼 색 (그라데이션용). 어두운 색을 그대로 섞으면 회색처럼 탁해져서.
function vivid(hex, light) {
  const n = parseInt(hex.replace("#", ""), 16);
  let r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  let h = 0, s = 0;
  const l = (max + min) / 2;
  if (d) {
    s = d / (1 - Math.abs(2 * l - 1));
    h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h *= 60; if (h < 0) h += 360;
  }
  return `hsl(${Math.round(h)} ${Math.round(Math.max(s, 0.45) * 100)}% ${Math.round(light * 100)}%)`;
}

// 대표 색이 어두운 영화는 분석 페이지를 검은 배경으로 (false로 바꾸면 항상 흰 배경)
const DARK_FOR_DARK_FILMS = true;

// 화면 전환 효과 켜고 끄기
const FX = {
  fade: true,     // 1. 영화관 불이 꺼지듯 화면이 어두워진 뒤 넘어감
  morph: true,    // 2. 포스터가 커지며 분석 페이지 포스터 자리로 이어짐 (크롬·사파리 최신)
  preview: false, // 3. 어두운 영화 포스터에 마우스를 올리면 메인이 미리 어두워짐
};

const isDarkFilm = f => DARK_FOR_DARK_FILMS && inkOn(f.color) === "#fff";

// 1. 커튼: 화면 전체를 덮는 막. 열고 닫으면서 색을 바꿈
const curtain = document.createElement("div");
curtain.className = "curtain";
document.body.appendChild(curtain);

function leaveTo(url, color) {
  if (!FX.fade || matchMedia("(prefers-reduced-motion: reduce)").matches) { location.href = url; return; }
  curtain.style.background = color;
  curtain.classList.add("on");
  setTimeout(() => { location.href = url; }, 450);
}
// 페이지가 열릴 때: 이전 페이지에서 닫힌 커튼 색으로 시작해서 천천히 걷힘
try {
  const from = sessionStorage.getItem("curtain");
  if (FX.fade && from) {
    curtain.style.background = from;
    curtain.classList.add("on", "instant");
    requestAnimationFrame(() => requestAnimationFrame(() => curtain.classList.remove("on", "instant")));
  }
  sessionStorage.removeItem("curtain");
} catch (e) {}
// 뒤로 가기로 돌아왔을 때 커튼이 덮인 채로 남지 않게
window.addEventListener("pageshow", e => { if (e.persisted) curtain.classList.remove("on"); });

function goWithCurtain(url, color) {
  try { sessionStorage.setItem("curtain", color); } catch (e) {}
  leaveTo(url, color);
}

const GOAL = 8; // 목표 편수 → 남은 칸만큼 빈 자리를 보여 줌


/* =========================================
   메인 페이지 (index.html)
   ========================================= */
const shelf = document.getElementById("shelf");

if (shelf) {
  const caption = document.getElementById("caption");
  const glow = document.getElementById("glow");
  const done = FILMS.filter(f => !f.upcoming).length; // 분석을 마친 영화 수
  const hint = done
    ? "Select a poster to read the analysis."
    : "First entry coming soon.";

  caption.textContent = hint;
  document.getElementById("count").textContent = `${done} / ${GOAL} films`;

  const slots = Math.max(GOAL, FILMS.length);

  for (let i = 0; i < slots; i++) {
    const f = FILMS[i];

    // 아직 채워지지 않은 자리
    if (!f) {
      const empty = document.createElement("span");
      empty.className = "card empty";
      empty.setAttribute("aria-hidden", "true");
      shelf.appendChild(empty);
      continue;
    }

    // 분석 전인 영화: 포스터만 흐리게 보이고, 눌러도 넘어가지 않음
    if (f.upcoming) {
      const soon = document.createElement("div");
      soon.className = "card upcoming";
      soon.tabIndex = 0;
      soon.setAttribute("aria-label", `${f.title} (${f.year}) 분석 준비 중`);
      soon.innerHTML = f.poster
        ? `<img src="${esc(f.poster)}" alt="" loading="lazy" onerror="this.remove()">`
        : `<span>${esc(f.title)}</span>`;
      const showSoon = () => {
        caption.innerHTML = `<b>${esc(f.title)}</b> <span class="mute">${esc(f.year)}</span><span class="line">Coming soon</span>`;
      };
      const hideSoon = () => { caption.textContent = hint; };
      soon.addEventListener("mouseenter", showSoon);
      soon.addEventListener("focus", showSoon);
      soon.addEventListener("mouseleave", hideSoon);
      soon.addEventListener("blur", hideSoon);
      shelf.appendChild(soon);
      continue;
    }

    // 영화 카드 (누르면 film.html?id=... 로 이동)
    const card = document.createElement("a");
    card.className = "card";
    card.href = `film.html?id=${encodeURIComponent(f.id)}`;
    card.style.setProperty("--film", f.color);
    card.setAttribute("aria-label", `${f.title} (${f.year}) 분석 보기`);

    if (f.poster) {
      card.innerHTML = `<img src="${esc(f.poster)}" alt="" loading="lazy" onerror="this.remove()">`;
      if (FX.morph) card.firstChild.style.viewTransitionName = `poster-${f.id}`;
    } else {
      // 포스터가 없으면 대표 색 블록
      card.classList.add("block");
      card.style.color = inkOn(f.color);
      card.innerHTML = `<span>${esc(f.title)}</span>`;
    }

    // 마우스를 올리면: 배경이 그 영화의 대표 색으로 살짝 물듦 + 캡션 변경
    const show = () => {
      // 화면 아래에서 대표 색 빛이 번지는 그라데이션
      glow.style.setProperty("--glow", vivid(f.color, 0.62));
      glow.style.setProperty("--glow-deep", vivid(f.color, 0.30));
      glow.classList.add("on");
      if (FX.preview && isDarkFilm(f)) document.body.classList.add("dim");
      caption.innerHTML = `<b>${esc(f.title)}</b> <span class="mute">${esc(f.year)}</span>`
        + (f.oneLine ? `<span class="line">${esc(f.oneLine)}</span>` : "");
    };
    const hide = () => {
      glow.classList.remove("on");
      document.body.classList.remove("dim");
      caption.textContent = hint;
    };
    card.addEventListener("mouseenter", show);
    card.addEventListener("focus", show);
    card.addEventListener("mouseleave", hide);
    card.addEventListener("blur", hide);

    // 누르면: 커튼을 그 영화 배경색(검정 또는 흰색)으로 닫고 넘어감
    card.addEventListener("click", e => {
      if (!FX.fade || e.metaKey || e.ctrlKey) return;
      e.preventDefault();
      if (FX.morph) { card.style.position = "relative"; card.style.zIndex = "101"; } // 누른 포스터는 커튼 위에 남겨 둠
      goWithCurtain(card.href, isDarkFilm(f) ? "#000" : "#fff");
    });

    shelf.appendChild(card);
  }
}


/* =========================================
   분석 페이지 (film.html)
   ========================================= */
const filmRoot = document.getElementById("film");

if (filmRoot) {
  const id = new URLSearchParams(location.search).get("id");
  const f = FILMS.find(x => x.id === id && !x.upcoming);

  if (!f) {
    filmRoot.innerHTML = `<p class="missing">Film not found. <a href="./">Back to all films</a></p>`;
  } else {
    document.title = `${f.title} | Film Archive`;
    document.body.style.setProperty("--film", f.color);
    document.body.style.setProperty("--film-ink", inkOn(f.color));
    document.body.style.setProperty("--film-soft", vivid(f.color, 0.62)); // 흰 배경용 밝은 색
    document.body.style.setProperty("--film-deep", vivid(f.color, 0.30)); // 검은 배경용 빛
    if (isDarkFilm(f)) document.body.classList.add("is-dark");

    // 목록으로 돌아갈 때는 흰 커튼
    document.querySelectorAll('a[href="./"]').forEach(a => a.addEventListener("click", e => {
      if (!FX.fade || e.metaKey || e.ctrlKey) return;
      e.preventDefault();
      goWithCurtain(a.href, "#fff");
    }));

    // ── 용어 설명: 글 속 용어를 찾아서, 처음 나올 때 한 번만 버튼으로 바꿈 ──
    const glossary = (typeof GLOSSARY !== "undefined") ? GLOSSARY : {};
    const termList = Object.keys(glossary).sort((a, b) => b.length - a.length); // 긴 용어 먼저 (롱 숏 > 숏)
    const termRegex = termList.length
      ? new RegExp(termList.map(t => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|"), "g")
      : null;
    const used = new Set();

    const withTerms = text => {
      const safe = esc(text);
      if (!termRegex) return safe;
      return safe.replace(termRegex, term => {
        if (used.has(term)) return term;
        used.add(term);
        return `<button type="button" class="term" data-term="${term}">${term}</button>`;
      });
    };

    // 내용이 있을 때만 그 칸을 만듦
    const section = (title, html) => html ? `<section><h2>${title}</h2>${html}</section>` : "";
    const prose = text => text ? `<p class="prose">${withTerms(text)}</p>` : "";

    const words = (f.words || []).filter(Boolean);
    const firstLook =
      (words.length ? `<p class="words">${words.map(w => `<span>${esc(w)}</span>`).join("")}</p>` : "")
      + prose(f.oneLine);

    const seq = f.sequence || {};
    const scene = (seq.time || seq.summary)
      ? `<p class="stamp">${esc(seq.time)}</p>${prose(seq.summary)}` : "";

    const choices = (f.choices || []).map(c => `
      <div class="choice">
        <h3><span class="area">${esc(c.area)}</span>${esc(c.element)}</h3>
        <dl>
          <dt>표현 <i>How</i></dt><dd>${withTerms(c.how)}</dd>
          <dt>효과 <i>Effect</i></dt><dd>${withTerms(c.effect)}</dd>
          <dt>의미 <i>Meaning</i></dt><dd>${withTerms(c.meaning)}</dd>
        </dl>
      </div>`).join("");

    const symbols = (f.symbols || []).filter(s => s.name).map(s => `
      <div class="symbol"><h3>${esc(s.name)}</h3>${prose(s.meaning)}</div>`).join("");

    filmRoot.innerHTML = `
      <div class="film-side">
        <div class="film-poster">
          ${f.poster ? `<img src="${esc(f.poster)}" alt="${esc(f.title)} 포스터" onerror="this.remove()"${FX.morph ? ` style="view-transition-name: poster-${esc(f.id)}"` : ""}>` : ""}
        </div>
        ${f.poster ? `<p class="credit">포스터 © 각 제작·배급사</p>` : ""}
      </div>

      <article class="film-body">
        <h1 class="film-title">${esc(f.title)}</h1>

        <dl class="facts">
          <dt>감독</dt><dd>${esc(f.director)}</dd>
          <dt>개봉</dt><dd>${esc(f.year)}</dd>
          <dt>장르</dt><dd>${esc(f.genre)}</dd>
          <dt>감상일</dt><dd>${esc(f.watched)}</dd>
          <dt>대표 색</dt>
          <dd><span class="chip"></span>${esc(f.color)}
            ${f.colorReason ? `<span class="reason">${esc(f.colorReason)}</span>` : ""}</dd>
        </dl>

        ${section("감상", firstLook)}
        ${section("알고 보면 좋은 것", prose(f.hint))}

        <!-- 여기부터 스포일러: 처음엔 흐리게 가려져 있음 -->
        <div class="gate">
          <p><b>Spoilers ahead.</b> <span>The ending is discussed below.</span></p>
          <button type="button" class="gate-btn" aria-controls="spoiler" aria-expanded="false">Reveal</button>
        </div>

        <div class="spoiler is-hidden" id="spoiler" inert>
          ${section("배경 지식", prose(f.background))}
          ${section("핵심 장면", scene)}
          ${section("영화적 선택", choices)}
          ${section("상징", symbols)}
          ${section("종합 해석", f.interpretation ? `<p class="verdict">${withTerms(f.interpretation)}</p>` : "")}
          ${section("나에게 남은 것", prose(f.takeaway))}
        </div>
      </article>`;

    // 스포일러 버튼: 누르면 보이고, 다시 누르면 다시 가려짐
    const btn = filmRoot.querySelector(".gate-btn");
    const spoiler = document.getElementById("spoiler");

    btn.addEventListener("click", () => {
      const hidden = spoiler.classList.toggle("is-hidden");
      spoiler.inert = hidden;                        // 가려져 있을 땐 클릭·선택·읽기 막기
      btn.textContent = hidden ? "Reveal" : "Hide";
      btn.setAttribute("aria-expanded", String(!hidden));
    });

    // 용어 설명 말풍선: 마우스를 올리거나, 누르거나, Tab으로 가면 뜸
    const tip = document.createElement("div");
    tip.className = "tip";
    tip.id = "tip";
    tip.setAttribute("role", "tooltip");
    document.body.appendChild(tip);

    const showTip = el => {
      const term = el.dataset.term;
      tip.innerHTML = `<b>${esc(term)}</b>${esc(glossary[term])}`;
      tip.classList.add("on");
      el.setAttribute("aria-describedby", "tip");

      // 화면 밖으로 안 나가게 위치 계산 (기본은 단어 위, 공간 없으면 아래)
      const r = el.getBoundingClientRect();
      const w = tip.offsetWidth, h = tip.offsetHeight;
      const left = Math.min(Math.max(8, r.left), window.innerWidth - w - 8);
      const top = r.top - h - 8 >= 8 ? r.top - h - 8 : r.bottom + 8;
      tip.style.left = `${left}px`;
      tip.style.top = `${top}px`;
    };
    const hideTip = () => {
      tip.classList.remove("on");
      filmRoot.querySelectorAll(".term[aria-describedby]").forEach(t => t.removeAttribute("aria-describedby"));
    };

    filmRoot.querySelectorAll(".term").forEach(el => {
      el.addEventListener("mouseenter", () => showTip(el));
      el.addEventListener("mouseleave", hideTip);
      el.addEventListener("focus", () => showTip(el));
      el.addEventListener("blur", hideTip);
      el.addEventListener("click", () => showTip(el)); // 휴대폰은 누르면 뜸
    });
    window.addEventListener("scroll", hideTip, { passive: true });
    document.addEventListener("keydown", e => { if (e.key === "Escape") hideTip(); });
  }
}
