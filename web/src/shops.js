// Dükkân menüleri (Kara Panter Tekel, Maviş Döner, Kırmızı Hamburger, Urfa Çiğköfte) ve ortak dükkân paneli:
// ürün listesi + görev listesi, klavye (1-9, Tab, Esc/G) ve dokunmatik.
//
// Ürün alanları: hp (can), boost (sn Panter Enerjisi), tipsy (sn çakırkeyif
// sallantısı), sober (çakırkeyfi giderir), parts (menü içeriği, yalnız yazı).

export const TEKEL_MENU = [
  { id: "tea", icon: "☕", name: "Demli Çay", price: 15, hp: 35, boost: 8, line: "Tavşan kanı çay geldi abi, afiyet olsun!" },
  { id: "soda", icon: "🥤", name: "Soğuk Gazoz", price: 30, hp: 50, boost: 12, line: "Buz gibi gazoz! İç de hararetin düşsün!" },
  { id: "volim", icon: "🧃", name: "Volim", price: 25, hp: 40, boost: 10, sober: true, line: "Volim buz gibi abi, kafayı açar!" },
  { id: "beer", icon: "🍺", name: "Soğuk Bira", price: 45, hp: 20, tipsy: 30, line: "Buz gibi bira! Ama içtiysen sürme abi, biraz yürü." },
  { id: "panter", icon: "⚡", name: "Panter Enerji", price: 60, hp: 70, boost: 18, line: "Kara Panter özel karışım! Gaza bas uç!" },
  { id: "menu-panter", icon: "🐆", name: "Kara Panter Menü", price: 80, hp: 100, boost: 20, sober: true,
    parts: "Panter Enerji + Volim + çekirdek", line: "Patron menüsü abi! Çekirdeği de benden!" },
  { id: "menu-mac", icon: "📺", name: "Maç Menüsü", price: 75, hp: 55, tipsy: 40,
    parts: "2 bira + gazoz + çekirdek", line: "Maç başlıyor abi! Motoru bırak, otur izle!" },
];

export const DONER_MENU = [
  { id: "ayran", icon: "🥛", name: "Köpüklü Ayran", price: 20, hp: 25, sober: true, line: "Bakır tasta köpüklü ayran, kafa yerine gelir!" },
  { id: "yarim", icon: "🥖", name: "Yarım Ekmek Döner", price: 55, hp: 45, boost: 4, line: "Yarım ekmek, bol soğanlı! Buyur abi!" },
  { id: "durum", icon: "🌯", name: "Döner Dürüm", price: 70, hp: 60, boost: 6, line: "Lavaşı kızarttım, dürüm sıcacık!" },
  { id: "menu-mavis", icon: "🍱", name: "Maviş Menü", price: 85, hp: 80, boost: 8, sober: true,
    parts: "Dürüm + köpüklü ayran", line: "Maviş Menü! Kedimiz bile bayılıyor buna!" },
  { id: "iskender", icon: "🍛", name: "İskender", price: 140, hp: 100, boost: 15,
    parts: "Tereyağlı, yoğurtlu", line: "Tereyağını gezdirdim abi, İskender geldi!" },
];

export const BURGER_MENU = [
  { id: "cola", icon: "🥤", name: "Buz Gibi Kola", price: 30, hp: 30, boost: 8, drink: true, line: "Kola buz gibi kanka, gazı bol!" },
  { id: "patates", icon: "🍟", name: "Çıtır Patates", price: 40, hp: 30, boost: 4, line: "Patates fritözden yeni çıktı, çıtır çıtır!" },
  { id: "kirmizi", icon: "🍔", name: "Kırmızı Burger", price: 95, hp: 70, boost: 8, line: "Izgara köfte, közlenmiş biber, kırmızı sos! Afiyet kanka!" },
  { id: "cheese", icon: "🧀", name: "Cheeseburger", price: 110, hp: 80, boost: 10, line: "Cheddar eridi kanka, sıcak sıcak ye!" },
  { id: "duble", icon: "🍱", name: "Duble Menü", price: 160, hp: 100, boost: 16, sober: true,
    parts: "Çift köfte + patates + ayran", line: "Duble Menü! Bunu bitiren motora zor biner kanka!" },
];

export const CIGKOFTE_MENU = [
  { id: "salgam", icon: "🍷", name: "Acılı Şalgam", price: 25, hp: 25, sober: true, drink: true, line: "Acılı şalgam gardaş, kafa açar, mide rahatlar!" },
  { id: "durum-cig", icon: "🌯", name: "Çiğköfte Dürüm", price: 60, hp: 50, boost: 6, line: "Bol marul, nar ekşili dürüm! Afiyet gardaş!" },
  { id: "acili", icon: "🌶️", name: "Acılı Dürüm", price: 65, hp: 50, boost: 14, line: "Urfa isotlu acılı! Gözünden yaş gelir ama gaza basarsın!" },
  { id: "urfa-menu", icon: "🍱", name: "Urfa Menü", price: 90, hp: 85, boost: 10, sober: true,
    parts: "2 dürüm + acılı şalgam", line: "Urfa Menü gardaş! Bizim memleketin hakkı!" },
  { id: "porsiyon", icon: "🥗", name: "Porsiyon Çiğköfte", price: 120, hp: 100, boost: 12,
    parts: "Marul, limon, nar ekşisi, lavaş", line: "Tepsiden taze yoğrulmuş porsiyon geldi gardaş!" },
];

/** Ürünün etkisini kısa yazıyla döndür: "+35 can · 8 sn enerji · ayıltır" */
export function effectText(it) {
  const out = [];
  if (it.hp) out.push(it.hp >= 100 ? "canı fuller" : `+${it.hp} can`);
  if (it.boost) out.push(`${it.boost} sn enerji`);
  if (it.sober) out.push("ayıltır");
  if (it.tipsy) out.push(`${it.tipsy} sn çakırkeyif`);
  return out.join(" · ");
}

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

/**
 * Ortak dükkân paneli. host: #shop-panel. Seçimler geri çağrılarla main.js'e gider:
 * onBuy(item) -> bool, onJob(job) -> bool, onCancelJob(), onClose().
 */
export class ShopPanel {
  constructor(host, { onBuy, onJob, onCancelJob, onClose }) {
    this.host = host;
    this.onBuy = onBuy;
    this.onJob = onJob;
    this.onCancelJob = onCancelJob;
    this.onClose = onClose;
    this.shop = null; // { id, name, sub, accent, menu, jobs: () => [], active: () => job|null }
    this.tab = "menu";
    this.open = false;
    this.money = 0;
    host.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b || !this.open) return;
      e.stopPropagation();
      if (b.dataset.tab) this.setTab(b.dataset.tab);
      else if (b.dataset.buy) this.buyIdx(+b.dataset.buy);
      else if (b.dataset.job) this.jobIdx(+b.dataset.job);
      else if (b.dataset.cancel) this.onCancelJob?.();
      else if (b.dataset.close) this.close();
    });
    // Panel tıklamaları oyuna (dokunmatik direksiyon, bakış) geçmesin
    for (const ev of ["pointerdown", "touchstart", "mousedown"]) host.addEventListener(ev, (e) => e.stopPropagation());
  }

  show(shop, money, tab = "menu") {
    this.shop = shop;
    this.money = money;
    this.tab = tab;
    this.open = true;
    this.host.hidden = false;
    this.host.style.setProperty("--shop-accent", shop.accent);
    this.render();
  }

  close() {
    if (!this.open) return;
    this.open = false;
    this.host.hidden = true;
    this.onClose?.();
  }

  setTab(t) {
    this.tab = t;
    this.render();
  }

  setMoney(m) {
    if (m === this.money) return;
    this.money = m;
    if (this.open) this.render();
  }

  buyIdx(i) {
    const it = this.shop?.menu[i];
    if (it && this.onBuy?.(it)) this.render();
    else this.render();
  }

  jobIdx(i) {
    const jobs = this.shop?.jobs() || [];
    const j = jobs[i];
    if (j && this.onJob?.(j)) this.close();
    else this.render();
  }

  /** Klavye: true dönerse olay tüketildi */
  key(e) {
    if (!this.open) return false;
    if (e.code === "Escape" || e.code === "KeyG" || e.code === "KeyB") { this.close(); return true; }
    if (e.code === "Tab") {
      this.setTab(this.tab === "menu" ? "jobs" : "menu");
      return true;
    }
    const m = /^(?:Digit|Numpad)([1-9])$/.exec(e.code);
    if (m) {
      const i = +m[1] - 1;
      if (this.tab === "menu") this.buyIdx(i);
      else if (this.shop.active()) { if (i === 0) this.onCancelJob?.(); this.render(); }
      else this.jobIdx(i);
      return true;
    }
    return false;
  }

  render() {
    const S = this.shop;
    if (!S) return;
    const money = Math.round(this.money);
    const active = S.active();
    let body = "";
    if (this.tab === "menu") {
      body = S.menu.map((it, i) => {
        const poor = money < it.price;
        return `<li class="shop-item${poor ? " poor" : ""}${it.parts ? " combo" : ""}">
          <span class="si-ico" aria-hidden="true">${it.icon}</span>
          <span class="si-txt"><b>${esc(it.name)}</b><small>${esc(it.parts ? it.parts + " · " : "")}${esc(effectText(it))}</small></span>
          <button type="button" data-buy="${i}" ${poor ? 'aria-disabled="true"' : ""}><kbd>${i + 1}</kbd>${it.price} ₺</button>
        </li>`;
      }).join("");
    } else if (active) {
      const own = active.shop === S.id;
      body = `<li class="shop-job active"><span class="si-ico" aria-hidden="true">${active.icon}</span>
        <span class="si-txt"><b>${esc(active.title)}</b><small>${own ? "Bu dükkândan aldığın görev sürüyor" : "Başka dükkânın görevi sürüyor"} · ${esc(active.stopName)}</small></span>
        <button type="button" data-cancel="1" class="danger"><kbd>1</kbd>İptal et</button></li>`;
    } else {
      body = S.jobs().map((j, i) => `<li class="shop-job${j.fragile ? " fragile" : ""}${j.hot ? " hot" : ""}">
          <span class="si-ico" aria-hidden="true">${j.icon}</span>
          <span class="si-txt"><b>${esc(j.title)}</b><small>${esc(j.desc)}</small>
            <em>${j.stops.length > 1 ? `${j.stops.length} durak · ` : ""}${esc(j.stops.map((s) => s.name).join(" → "))} · ${j.par} sn</em></span>
          <button type="button" data-job="${i}"><kbd>${i + 1}</kbd>+${j.pay} ₺</button>
        </li>`).join("");
    }
    this.host.innerHTML = `<div class="shop-card" role="dialog" aria-label="${esc(S.name)}">
      <header><div class="shop-title"><b>${esc(S.name)}</b><small>${esc(S.sub)}</small></div>
        <div class="shop-wallet"><small>CÜZDAN</small><b>${money} ₺</b></div>
        <button type="button" class="shop-x" data-close="1" aria-label="Kapat">✕</button></header>
      <nav class="shop-tabs"><button type="button" data-tab="menu" class="${this.tab === "menu" ? "on" : ""}">Menü</button>
        <button type="button" data-tab="jobs" class="${this.tab === "jobs" ? "on" : ""}">Görevler${active ? " •" : ""}</button></nav>
      <ul class="shop-list">${body}</ul>
      <footer class="desk-only"><kbd>1-${Math.max(1, this.tab === "menu" ? S.menu.length : 4)}</kbd> seç · <kbd>Tab</kbd> sekme · <kbd>Esc</kbd> kapat</footer>
    </div>`;
  }
}
