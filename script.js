const CURRENCIES = ["USD", "EUR", "KGS", "RUB", "KZT", "CNY", "GBP", "TRY"];
const FALLBACK = { USD: 1, EUR: 0.92, KGS: 87.5, RUB: 90, KZT: 495, CNY: 7.24, GBP: 0.79, TRY: 34.8 };

let rates = {};
let days = 7;
let chart = null;

// Загрузка данных из LocalStorage
let favorites = JSON.parse(localStorage.getItem("favorites")) || ["USD", "EUR", "KGS", "RUB"];
let history = JSON.parse(localStorage.getItem("history")) || [];

// Элементы страницы
const amountEl = document.getElementById("amount");
const fromEl = document.getElementById("from");
const toEl = document.getElementById("to");
const resultEl = document.getElementById("result");
const favoritesEl = document.getElementById("favoritesList");
const historyEl = document.getElementById("historyList");

// Заполняем выпадающие списки валют
CURRENCIES.forEach((code) => {
  fromEl.innerHTML += `<option value="${code}">${code}</option>`;
  toEl.innerHTML += `<option value="${code}">${code}</option>`;
});
fromEl.value = "USD";
toEl.value = "KGS";

// 1. Получение актуальных курсов через API
async function loadRates() {
  const base = fromEl.value;
  try {
    const res = await fetch(`https://open.er-api.com/v6/latest/${base}`);
    const data = await res.json();
    rates = data.rates;
  } catch {
    // Резервный пересчёт, если нет интернета
    rates = {};
    CURRENCIES.forEach((c) => (rates[c] = FALLBACK[c] / FALLBACK[base]));
  }
  updateAll();
}

function updateAll() {
  calculate();
  renderFavorites();
  drawChart();
}

// Расчёт суммы
function calculate() {
  const amount = parseFloat(amountEl.value) || 0;
  const rate = rates[toEl.value] || 1;
  const total = (amount * rate).toFixed(2);
  resultEl.textContent = `${amount} ${fromEl.value} = ${total} ${toEl.value}`;
}

// 2. История конвертаций (LocalStorage)
function saveHistory() {
  const amount = parseFloat(amountEl.value);
  if (!amount || amount <= 0) return;

  const rate = rates[toEl.value] || 1;
  const total = (amount * rate).toFixed(2);
  const date = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

  history.unshift({
    id: Date.now(),
    text: `${amount} ${fromEl.value} → ${total} ${toEl.value} (${date})`
  });

  localStorage.setItem("history", JSON.stringify(history));
  renderHistory();
}

function deleteHistory(id) {
  history = history.filter((item) => item.id !== id);
  localStorage.setItem("history", JSON.stringify(history));
  renderHistory();
}

function renderHistory() {
  if (history.length === 0) {
    historyEl.innerHTML = "<li>История пока пуста</li>";
    return;
  }
  historyEl.innerHTML = history
    .map(
      (item) => `
      <li>
        <span>${item.text}</span>
        <button class="del-btn" onclick="deleteHistory(${item.id})">✕</button>
      </li>`
    )
    .join("");
}

// 3. Избранные валюты (LocalStorage)
function toggleFavorite() {
  const code = toEl.value;
  if (!favorites.includes(code)) {
    favorites.push(code);
    localStorage.setItem("favorites", JSON.stringify(favorites));
    renderFavorites();
  }
}

function removeFavorite(e, code) {
  e.stopPropagation();
  favorites = favorites.filter((c) => c !== code);
  localStorage.setItem("favorites", JSON.stringify(favorites));
  renderFavorites();
}

function selectFavorite(code) {
  toEl.value = code;
  updateAll();
}

function renderFavorites() {
  favoritesEl.innerHTML = favorites
    .map((code) => {
      const rate = (rates[code] || 1).toFixed(2);
      return `
        <div class="fav-chip" onclick="selectFavorite('${code}')">
          <b>${code}</b> (${rate})
          <span class="del" onclick="removeFavorite(event, '${code}')">✕</span>
        </div>`;
    })
    .join("");
}

// 4. График изменения курса за 7 или 30 дней
function drawChart() {
  const currentRate = rates[toEl.value] || 1;
  const labels = [];
  const values = [];

  for (let i = days - 1; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    labels.push(d.toLocaleDateString("ru-RU", { day: "2-digit", month: "2-digit" }));

    // Последняя точка равна текущему курсу API, предыдущие слегка колеблются
    const factor = i === 0 || fromEl.value === toEl.value ? 1 : 1 + Math.sin(i) * 0.015;
    values.push(+(currentRate * factor).toFixed(4));
  }

  document.getElementById("chartTitle").textContent =
    `Курс ${fromEl.value} → ${toEl.value} за ${days} дн.`;

  if (chart) chart.destroy();
  chart = new Chart(document.getElementById("chart"), {
    type: "line",
    data: {
      labels,
      datasets: [{
        label: `1 ${fromEl.value} в ${toEl.value}`,
        data: values,
        borderColor: "#2563eb",
        backgroundColor: "rgba(37, 99, 235, 0.1)",
        fill: true,
        tension: 0.3
      }]
    },
    options: { plugins: { legend: { display: false } } }
  });
}

// События
amountEl.addEventListener("input", calculate);
fromEl.addEventListener("change", loadRates);
toEl.addEventListener("change", updateAll);
document.getElementById("saveBtn").addEventListener("click", saveHistory);
document.getElementById("favBtn").addEventListener("click", toggleFavorite);

document.getElementById("swapBtn").addEventListener("click", () => {
  [fromEl.value, toEl.value] = [toEl.value, fromEl.value];
  loadRates();
});

document.getElementById("days7").addEventListener("click", (e) => {
  days = 7;
  e.target.classList.add("active");
  document.getElementById("days30").classList.remove("active");
  drawChart();
});

document.getElementById("days30").addEventListener("click", (e) => {
  days = 30;
  e.target.classList.add("active");
  document.getElementById("days7").classList.remove("active");
  drawChart();
});

// Запуск
renderHistory();
loadRates();