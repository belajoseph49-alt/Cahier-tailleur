import { n as __toESM } from "./rolldown-runtime-C78Zp_UF.js";
import { Bt as CalendarDays, F as Scissors, Gt as Banknote, L as Ruler, Nt as ChevronRight, Pt as ChevronLeft, St as Download, U as Plus, Y as Minus, Zt as require_react, g as Trash2, h as TrendingUp, i as Wallet, m as TriangleAlert, q as Package, s as Users } from "./vendor-icons-CH3NcIQw.js";
import { D as resolveOrderStage, O as triggerCsvDownload, S as getActiveCurrency, T as isStockLow, b as estimateFabricLength, c as formatMoney, d as ta, g as computeMonthlyFinance, h as computeDailyAtelierAlerts, m as buildOrdersCsv, p as buildExpensesCsv, s as formatDateDisplay, v as computeWorkerPayroll } from "./index-D-TZZTUX.js";
import { t as require_jsx_runtime } from "./vendor-react-GcDMGQRk.js";
// src/components/AtelierToolsView.tsx
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var import_jsx_runtime = require_jsx_runtime();
var EXPENSE_CATEGORIES = [
	"fil_mercerie",
	"tissu",
	"loyer_elec",
	"salaires",
	"transport",
	"autre"
];
var STOCK_CATEGORIES = [
	"tissu",
	"doublure",
	"mercerie",
	"accessoire"
];
var STOCK_UNITS = [
	"m",
	"yards",
	"pcs",
	"bobines"
];
var YARDAGE_GARMENT_IDS = [
	"grand_boubou",
	"boubou_simple",
	"kaftan",
	"kaba",
	"robe_sirene",
	"robe_evasee",
	"ensemble_pagne",
	"chemise",
	"pantalon",
	"jupe",
	"costume_2",
	"costume_3"
];
var GARMENT_SIZES = [
	"S",
	"M",
	"L",
	"XL",
	"XXL"
];
function getLocaleForLang(lang) {
	return lang === "ar" ? "ar" : lang === "en" || lang === "pcm" ? "en-US" : lang === "es" ? "es-ES" : lang === "de" ? "de-DE" : lang === "zh" ? "zh-CN" : "fr-FR";
}
function getWeekdayLabels(lang) {
	const locale = getLocaleForLang(lang);
	try {
		const fmt = new Intl.DateTimeFormat(locale, { weekday: "short" });
		return Array.from({ length: 7 }, (_, i) => fmt.format(new Date(2024, 0, 1 + i)));
	} catch {
		return [
			"Lun",
			"Mar",
			"Mer",
			"Jeu",
			"Ven",
			"Sam",
			"Dim"
		];
	}
}
function pad2(n) {
	return String(n).padStart(2, "0");
}
function getMonthLabel(year, monthIdx, lang) {
	const locale = getLocaleForLang(lang);
	try {
		return new Intl.DateTimeFormat(locale, {
			month: "long",
			year: "numeric"
		}).format(new Date(year, monthIdx, 1));
	} catch {
		return `${year}-${pad2(monthIdx + 1)}`;
	}
}
function AtelierToolsView({ lang, orders, metaMap, expenses, stockItems, advances, currentMonthKey, collectedThisMonth, todayISO, tomorrowISO, onOpenOrderPro, onAddExpense, onDeleteExpense, onAddStock, onUpdateStockQty, onDeleteStock, onAddAdvance, onDeleteAdvance }) {
	const [activeTab, setActiveTab] = import_react.useState("agenda");
	const [calYear, setCalYear] = import_react.useState(() => Number(todayISO.slice(0, 4)) || (/* @__PURE__ */ new Date()).getFullYear());
	const [calMonth, setCalMonth] = import_react.useState(() => (Number(todayISO.slice(5, 7)) || (/* @__PURE__ */ new Date()).getMonth() + 1) - 1);
	const [selectedDayISO, setSelectedDayISO] = import_react.useState(todayISO);
	const [calcGarment, setCalcGarment] = import_react.useState("grand_boubou");
	const [calcSize, setCalcSize] = import_react.useState("L");
	const [calcWidth, setCalcWidth] = import_react.useState(150);
	const [expLabel, setExpLabel] = import_react.useState("");
	const [expCat, setExpCat] = import_react.useState("fil_mercerie");
	const [expAmount, setExpAmount] = import_react.useState("");
	const [expDate, setExpDate] = import_react.useState(todayISO);
	const [expNote, setExpNote] = import_react.useState("");
	const [stockName, setStockName] = import_react.useState("");
	const [stockCat, setStockCat] = import_react.useState("tissu");
	const [stockQty, setStockQty] = import_react.useState("1");
	const [stockUnit, setStockUnit] = import_react.useState("yards");
	const [stockMin, setStockMin] = import_react.useState("2");
	const [stockCost, setStockCost] = import_react.useState("0");
	const [advWorker, setAdvWorker] = import_react.useState("");
	const [advAmount, setAdvAmount] = import_react.useState("");
	const [advDate, setAdvDate] = import_react.useState(todayISO);
	const [advNote, setAdvNote] = import_react.useState("");
	const alerts = import_react.useMemo(() => computeDailyAtelierAlerts(orders, metaMap, stockItems, todayISO, tomorrowISO), [
		orders,
		metaMap,
		stockItems,
		todayISO,
		tomorrowISO
	]);
	const finance = import_react.useMemo(() => computeMonthlyFinance(collectedThisMonth, expenses, currentMonthKey), [
		collectedThisMonth,
		expenses,
		currentMonthKey
	]);
	const monthExpenses = import_react.useMemo(() => expenses.filter((e) => e.monthKey === currentMonthKey || e.date.startsWith(currentMonthKey)).slice().sort((a, b) => b.date.localeCompare(a.date)), [expenses, currentMonthKey]);
	const payroll = import_react.useMemo(() => computeWorkerPayroll(orders, metaMap, advances), [
		orders,
		metaMap,
		advances
	]);
	const lowStockCount = import_react.useMemo(() => stockItems.filter(isStockLow).length, [stockItems]);
	const yardage = import_react.useMemo(() => estimateFabricLength(calcGarment, calcSize, calcWidth), [
		calcGarment,
		calcSize,
		calcWidth
	]);
	const calendarData = import_react.useMemo(() => {
		const startOffset = (new Date(calYear, calMonth, 1).getDay() + 6) % 7;
		const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
		const eventsByDay = /* @__PURE__ */ new Map();
		for (const o of orders) {
			if (o.date) {
				const cur = eventsByDay.get(o.date) ?? {
					deliveries: [],
					fittings: []
				};
				cur.deliveries.push(o);
				eventsByDay.set(o.date, cur);
			}
			const fit = metaMap[o.id]?.fittingDate;
			if (fit) {
				const cur = eventsByDay.get(fit) ?? {
					deliveries: [],
					fittings: []
				};
				cur.fittings.push(o);
				eventsByDay.set(fit, cur);
			}
		}
		const cells = [];
		for (let i = 0; i < startOffset; i += 1) cells.push({
			iso: null,
			day: null
		});
		for (let d = 1; d <= daysInMonth; d += 1) cells.push({
			iso: `${calYear}-${pad2(calMonth + 1)}-${pad2(d)}`,
			day: d
		});
		return {
			cells,
			eventsByDay
		};
	}, [
		calYear,
		calMonth,
		orders,
		metaMap
	]);
	const selectedDayEvents = calendarData.eventsByDay.get(selectedDayISO) ?? {
		deliveries: [],
		fittings: []
	};
	const shiftMonth = (delta) => {
		let m = calMonth + delta;
		let y = calYear;
		if (m < 0) {
			m = 11;
			y -= 1;
		} else if (m > 11) {
			m = 0;
			y += 1;
		}
		setCalYear(y);
		setCalMonth(m);
	};
	const handleSubmitExpense = (e) => {
		e.preventDefault();
		const amt = Math.round(Number(expAmount) || 0);
		if (!expLabel.trim() || amt <= 0) return;
		const d = expDate || todayISO;
		onAddExpense({
			label: expLabel.trim(),
			category: expCat,
			amount: amt,
			date: d,
			monthKey: d.slice(0, 7),
			note: expNote.trim() || void 0
		});
		setExpLabel("");
		setExpAmount("");
		setExpNote("");
	};
	const handleSubmitStock = (e) => {
		e.preventDefault();
		if (!stockName.trim()) return;
		onAddStock({
			name: stockName.trim(),
			category: stockCat,
			qty: Math.max(0, Number(stockQty) || 0),
			unit: stockUnit,
			minAlert: Math.max(0, Number(stockMin) || 0),
			unitCost: Math.max(0, Math.round(Number(stockCost) || 0))
		});
		setStockName("");
		setStockQty("1");
		setStockCost("0");
	};
	const handleSubmitAdvance = (e) => {
		e.preventDefault();
		const amt = Math.round(Number(advAmount) || 0);
		if (!advWorker.trim() || amt <= 0) return;
		onAddAdvance({
			workerName: advWorker.trim(),
			amount: amt,
			date: advDate || todayISO,
			note: advNote.trim() || void 0
		});
		setAdvWorker("");
		setAdvAmount("");
		setAdvNote("");
	};
	const tabs = [
		{
			id: "agenda",
			label: ta(lang, "tabAgenda"),
			icon: CalendarDays,
			anim: "fx-ico-bell",
			sound: "tap",
			badge: alerts.lateDeliveries + alerts.fittingsSoon || void 0,
			badgeTone: alerts.lateDeliveries > 0 ? "alert" : "neutral"
		},
		{
			id: "finance",
			label: ta(lang, "tabFinance"),
			icon: Wallet,
			anim: "fx-ico-wallet",
			sound: "coin"
		},
		{
			id: "stock",
			label: ta(lang, "tabStock"),
			icon: Package,
			anim: "fx-ico-layers",
			sound: "pop",
			badge: lowStockCount || void 0,
			badgeTone: "alert"
		},
		{
			id: "team",
			label: ta(lang, "tabTeam"),
			icon: Users,
			anim: "fx-ico-users",
			sound: "pop",
			badge: payroll.length || void 0,
			badgeTone: "neutral"
		}
	];
	const activeCurrency = getActiveCurrency();
	return /* @__PURE__ */ import_jsx_runtime.jsxs("section", {
		className: "w-full space-y-5",
		children: [
			/* @__PURE__ */ import_jsx_runtime.jsx("div", {
				className: "flex items-center gap-2 overflow-x-auto pb-0.5",
				children: tabs.map((tItem) => {
					const Icon = tItem.icon;
					const active = activeTab === tItem.id;
					return /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
						type: "button",
						"data-sound": tItem.sound,
						onClick: () => setActiveTab(tItem.id),
						className: `group fx-btn min-h-[44px] px-4 py-2 rounded-2xl border text-xs sm:text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-all ${active ? "bg-[#0f5c46] border-[#0f5c46] text-white dark:bg-[#d8b268] dark:border-[#d8b268] dark:text-[#0b0f0d] shadow-xs" : "bg-white dark:bg-[#131916] border-[#dfe5e0] dark:border-[#232d28] text-[#3b4741] dark:text-[#c7d2cb] hover:bg-[#ebf4f0] dark:hover:bg-[#19211d]"}`,
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsx(Icon, { className: `w-4 h-4 shrink-0 ${tItem.anim}` }),
							/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: tItem.label }),
							tItem.badge !== void 0 && /* @__PURE__ */ import_jsx_runtime.jsx("span", {
								className: `font-mono-num text-[11px] font-bold px-1.5 py-0.5 rounded-md leading-none ${active ? "bg-white/20 text-white dark:bg-black/15 dark:text-[#0b0f0d]" : tItem.badgeTone === "alert" ? "bg-[#fdf2f2] dark:bg-[#2d1616] text-[#b92b27] dark:text-[#f27c75]" : "bg-[#ebf4f0] dark:bg-[#10241c] text-[#0f5c46] dark:text-[#36c18b]"}`,
								children: tItem.badge
							})
						]
					}, tItem.id);
				})
			}),
			activeTab === "agenda" && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "space-y-5",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "rounded-3xl border border-[#dfe5e0] dark:border-[#232d28] bg-white dark:bg-[#131916] p-4 sm:p-5 shadow-xs space-y-3",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex items-center justify-between gap-2",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("h2", {
							className: "font-display text-base sm:text-lg font-semibold text-[#101613] dark:text-[#f1f4f2] flex items-center gap-2",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(Scissors, { className: "w-4 h-4 text-[#0f5c46] dark:text-[#d8b268] fx-ico-snip" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: ta(lang, "morningBriefTitle") })]
						}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
							className: "text-xs font-mono-num text-[#6c7770] dark:text-[#89988f] ltr-num",
							children: formatDateDisplay(todayISO)
						})]
					}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
						className: "grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5",
						children: [
							{
								label: ta(lang, "lateAlert"),
								value: alerts.lateDeliveries,
								tone: "danger"
							},
							{
								label: ta(lang, "tomorrowAlert"),
								value: alerts.tomorrowDeliveries,
								tone: "warn"
							},
							{
								label: ta(lang, "fittingsAlert"),
								value: alerts.fittingsSoon,
								tone: "info"
							},
							{
								label: ta(lang, "readyAlert"),
								value: alerts.readyToPickup,
								tone: "ok"
							},
							{
								label: ta(lang, "savAlert"),
								value: alerts.openAlterations,
								tone: "warn"
							},
							{
								label: ta(lang, "lowStockAlert"),
								value: alerts.lowStockCount,
								tone: alerts.lowStockCount > 0 ? "danger" : "ok"
							}
						].map((stat) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "rounded-2xl border border-[#e8ede9] dark:border-[#202924] bg-[#f7f9f7] dark:bg-[#0d1310] px-3 py-2.5",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: `font-mono-num text-xl font-bold leading-tight ltr-num ${stat.value === 0 ? "text-[#6c7770] dark:text-[#7f8d85]" : stat.tone === "danger" ? "text-[#b92b27] dark:text-[#f27c75]" : stat.tone === "warn" ? "text-[#9e6e1d] dark:text-[#d8b268]" : stat.tone === "info" ? "text-[#155db0] dark:text-[#74b3fa]" : "text-[#0f5c46] dark:text-[#36c18b]"}`,
								children: stat.value
							}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "text-[11px] font-medium text-[#5b665f] dark:text-[#98a69e] mt-0.5 truncate first-letter:uppercase",
								children: stat.label
							})]
						}, stat.label))
					})]
				}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "grid grid-cols-1 xl:grid-cols-12 gap-5 items-start",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "xl:col-span-7 rounded-3xl border border-[#dfe5e0] dark:border-[#232d28] bg-white dark:bg-[#131916] p-4 sm:p-5 shadow-xs space-y-4",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex items-center justify-between gap-2",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
									className: "font-display text-base sm:text-lg font-semibold text-[#101613] dark:text-[#f1f4f2] capitalize",
									children: getMonthLabel(calYear, calMonth, lang)
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex items-center gap-1.5",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("button", {
										type: "button",
										"data-sound": "tap",
										"aria-label": ta(lang, "prevMonthLabel"),
										onClick: () => shiftMonth(-1),
										className: "w-9 h-9 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] flex items-center justify-center hover:bg-[#eff3f0] dark:hover:bg-[#1d2621] cursor-pointer",
										children: /* @__PURE__ */ import_jsx_runtime.jsx(ChevronLeft, { className: "w-4 h-4 rtl:rotate-180" })
									}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
										type: "button",
										"data-sound": "tap",
										"aria-label": ta(lang, "nextMonthLabel"),
										onClick: () => shiftMonth(1),
										className: "w-9 h-9 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] flex items-center justify-center hover:bg-[#eff3f0] dark:hover:bg-[#1d2621] cursor-pointer",
										children: /* @__PURE__ */ import_jsx_runtime.jsx(ChevronRight, { className: "w-4 h-4 rtl:rotate-180" })
									})]
								})]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("div", {
								className: "grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-[#6c7770] dark:text-[#89988f]",
								children: getWeekdayLabels(lang).map((w, idx) => /* @__PURE__ */ import_jsx_runtime.jsx("div", {
									className: "py-1 truncate",
									children: w
								}, `${w}-${idx}`))
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("div", {
								className: "grid grid-cols-7 gap-1",
								children: calendarData.cells.map((cell, idx) => {
									if (!cell.iso) return /* @__PURE__ */ import_jsx_runtime.jsx("div", { className: "h-11 sm:h-12" }, `empty-${idx}`);
									const ev = calendarData.eventsByDay.get(cell.iso);
									const delivCount = ev?.deliveries.length ?? 0;
									const fitCount = ev?.fittings.length ?? 0;
									const isToday = cell.iso === todayISO;
									const isSelected = cell.iso === selectedDayISO;
									return /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
										type: "button",
										"data-sound": "pop",
										onClick: () => setSelectedDayISO(cell.iso),
										className: `h-11 sm:h-12 rounded-xl border flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-all ${isSelected ? "bg-[#0f5c46] border-[#0f5c46] text-white dark:bg-[#d8b268] dark:border-[#d8b268] dark:text-[#0b0f0d] font-bold shadow-xs" : isToday ? "bg-[#ebf4f0] border-[#8fc8b0] text-[#0f5c46] dark:bg-[#10241c] dark:border-[#2a624a] dark:text-[#36c18b] font-bold" : "bg-[#f7f9f7] border-transparent text-[#101613] dark:bg-[#0d1310] dark:text-[#e9eeeb] hover:border-[#cfd8d2] dark:hover:border-[#2d3b34]"}`,
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
											className: "text-xs font-mono-num leading-none",
											children: cell.day
										}), (delivCount > 0 || fitCount > 0) && /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
											className: "flex items-center gap-0.5",
											children: [delivCount > 0 && /* @__PURE__ */ import_jsx_runtime.jsx("span", { className: `w-1.5 h-1.5 rounded-full ${isSelected ? "bg-[#f0c954] dark:bg-[#0b0f0d]" : "bg-[#d97706]"}` }), fitCount > 0 && /* @__PURE__ */ import_jsx_runtime.jsx("span", { className: `w-1.5 h-1.5 rounded-full ${isSelected ? "bg-white dark:bg-[#0f5c46]" : "bg-[#155db0]"}` })]
										})]
									}, cell.iso);
								})
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "pt-3 border-t border-[#e8ede9] dark:border-[#1e2722] space-y-2",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
									className: "text-xs font-bold text-[#4e5953] dark:text-[#a9b5ae] flex items-center justify-between",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
										className: "font-mono-num ltr-num",
										children: formatDateDisplay(selectedDayISO)
									}), /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
										className: "text-[11px] font-medium text-[#6c7770]",
										children: [
											selectedDayEvents.deliveries.length,
											" ",
											ta(lang, "deliveriesShort"),
											" · ",
											selectedDayEvents.fittings.length,
											" ",
											ta(lang, "fittingsAlert")
										]
									})]
								}), selectedDayEvents.deliveries.length === 0 && selectedDayEvents.fittings.length === 0 ? /* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-xs text-[#6c7770] dark:text-[#89988f] py-2",
									children: ta(lang, "noDataYet")
								}) : /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "space-y-1.5",
									children: [selectedDayEvents.deliveries.map((o) => {
										const stage = resolveOrderStage(metaMap[o.id], o.livre);
										return /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
											type: "button",
											"data-sound": "snip",
											onClick: () => onOpenOrderPro(o),
											className: "w-full rounded-xl border border-[#dfe5e0] dark:border-[#232d28] bg-[#f7f9f7] dark:bg-[#0d1310] px-3 py-2 flex items-center justify-between gap-2 text-start hover:border-[#0f5c46] dark:hover:border-[#d8b268] cursor-pointer transition-colors",
											children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
												className: "min-w-0",
												children: [/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
													className: "text-sm font-semibold text-[#101613] dark:text-[#f1f4f2] truncate",
													children: [
														o.habit,
														" · ",
														o.nom
													]
												}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
													className: "text-[11px] text-[#5b665f] dark:text-[#98a69e]",
													children: [ta(lang, `stage_${stage}`), metaMap[o.id]?.assignedTo ? ` · ${metaMap[o.id].assignedTo}` : ""]
												})]
											}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: "text-[11px] font-semibold text-[#0f5c46] dark:text-[#d8b268] shrink-0",
												children: ta(lang, "followBtn")
											})]
										}, `d-${o.id}`);
									}), selectedDayEvents.fittings.filter((f) => !selectedDayEvents.deliveries.some((d) => d.id === f.id)).map((o) => /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
										type: "button",
										"data-sound": "snip",
										onClick: () => onOpenOrderPro(o),
										className: "w-full rounded-xl border border-[#c7d9f2] dark:border-[#243c5c] bg-[#f2f7fd] dark:bg-[#0f1b2b] px-3 py-2 flex items-center justify-between gap-2 text-start cursor-pointer",
										children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "min-w-0",
											children: [/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
												className: "text-sm font-semibold text-[#101613] dark:text-[#f1f4f2] truncate",
												children: [
													o.habit,
													" · ",
													o.nom
												]
											}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
												className: "text-[11px] text-[#155db0] dark:text-[#74b3fa]",
												children: ta(lang, "fittingDate")
											})]
										}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
											className: "text-[11px] font-semibold text-[#155db0] dark:text-[#74b3fa] shrink-0",
											children: ta(lang, "followBtn")
										})]
									}, `f-${o.id}`))]
								})]
							})
						]
					}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "xl:col-span-5 rounded-3xl border border-[#dfe5e0] dark:border-[#232d28] bg-white dark:bg-[#131916] p-4 sm:p-5 shadow-xs space-y-4",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex items-start gap-3",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("div", {
									className: "w-10 h-10 rounded-xl bg-[#f7f1e3] dark:bg-[#262116] border border-[#e3d4b5] dark:border-[#4b3e24] flex items-center justify-center text-[#a87e34] dark:text-[#d8b268] shrink-0",
									children: /* @__PURE__ */ import_jsx_runtime.jsx(Ruler, { className: "w-5 h-5 fx-ico-ruler" })
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
									className: "font-display text-base sm:text-lg font-semibold text-[#101613] dark:text-[#f1f4f2]",
									children: ta(lang, "yardageCalcTitle")
								}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-xs text-[#5b665f] dark:text-[#a9b5ae]",
									children: ta(lang, "calcSubtitle")
								})] })]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "space-y-3",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
										className: "block space-y-1 text-xs font-semibold text-[#3b4741] dark:text-[#c7d2cb]",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: ta(lang, "calcModelLabel") }), /* @__PURE__ */ import_jsx_runtime.jsx("select", {
											value: calcGarment,
											onChange: (e) => setCalcGarment(e.target.value),
											className: "w-full min-h-[42px] px-3 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f7f9f7] dark:bg-[#0d1310] text-sm text-[#101613] dark:text-[#f1f4f2]",
											children: YARDAGE_GARMENT_IDS.map((id) => /* @__PURE__ */ import_jsx_runtime.jsx("option", {
												value: id,
												children: ta(lang, `garment_${id}`)
											}, id))
										})]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "space-y-1",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
											className: "block text-xs font-semibold text-[#3b4741] dark:text-[#c7d2cb]",
											children: ta(lang, "calcSizeLabel")
										}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
											className: "grid grid-cols-5 gap-1.5",
											children: GARMENT_SIZES.map((sz) => /* @__PURE__ */ import_jsx_runtime.jsx("button", {
												type: "button",
												"data-sound": "pop",
												onClick: () => setCalcSize(sz),
												className: `min-h-[38px] rounded-xl border text-xs font-bold cursor-pointer transition-colors ${calcSize === sz ? "bg-[#0f5c46] border-[#0f5c46] text-white dark:bg-[#d8b268] dark:border-[#d8b268] dark:text-[#0b0f0d]" : "bg-[#f7f9f7] border-[#dfe5e0] text-[#4e5953] dark:bg-[#0d1310] dark:border-[#2a3630] dark:text-[#a9b5ae]"}`,
												children: sz
											}, sz))
										})]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "space-y-1",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
											className: "block text-xs font-semibold text-[#3b4741] dark:text-[#c7d2cb]",
											children: ta(lang, "calcWidthLabel")
										}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
											className: "grid grid-cols-2 gap-2",
											children: [115, 150].map((w) => /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
												type: "button",
												"data-sound": "pop",
												onClick: () => setCalcWidth(w),
												className: `min-h-[38px] rounded-xl border text-xs font-semibold font-mono-num cursor-pointer transition-colors ${calcWidth === w ? "bg-[#0f5c46] border-[#0f5c46] text-white dark:bg-[#d8b268] dark:border-[#d8b268] dark:text-[#0b0f0d]" : "bg-[#f7f9f7] border-[#dfe5e0] text-[#4e5953] dark:bg-[#0d1310] dark:border-[#2a3630] dark:text-[#a9b5ae]"}`,
												children: [w, " cm"]
											}, w))
										})]
									})
								]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "grid grid-cols-3 gap-2.5 pt-2",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "rounded-2xl bg-[#ebf4f0] dark:bg-[#10241c] border border-[#c5e2d5] dark:border-[#1f4f3c] p-3 text-center",
										children: [/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
											className: "font-mono-num text-xl font-bold text-[#0f5c46] dark:text-[#36c18b] ltr-num",
											children: [yardage.meters, " m"]
										}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "text-[11px] font-medium text-[#4e5953] dark:text-[#a9b5ae]",
											children: ta(lang, "unitMeters")
										})]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "rounded-2xl bg-[#fbf6ea] dark:bg-[#241f14] border border-[#e3d4b5] dark:border-[#4b3e24] p-3 text-center",
										children: [/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
											className: "font-mono-num text-xl font-bold text-[#8c641c] dark:text-[#d8b268] ltr-num",
											children: [yardage.yards, " yd"]
										}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "text-[11px] font-medium text-[#4e5953] dark:text-[#a9b5ae]",
											children: ta(lang, "unitYards")
										})]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "rounded-2xl bg-[#f4f6f4] dark:bg-[#0d1310] border border-[#dfe5e0] dark:border-[#2a3630] p-3 text-center",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "font-mono-num text-xl font-bold text-[#101613] dark:text-[#f1f4f2] ltr-num",
											children: yardage.pagnes
										}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "text-[11px] font-medium text-[#4e5953] dark:text-[#a9b5ae]",
											children: yardage.pagnes > 1 ? ta(lang, "unitPagnes") : ta(lang, "unitPagne")
										})]
									})
								]
							})
						]
					})]
				})]
			}),
			activeTab === "finance" && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "space-y-5",
				children: [
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "grid grid-cols-1 sm:grid-cols-3 gap-3.5",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "rounded-3xl border border-[#dfe5e0] dark:border-[#232d28] bg-white dark:bg-[#131916] p-5 shadow-xs",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
									className: "text-xs font-semibold text-[#5b665f] dark:text-[#a9b5ae] flex items-center gap-1.5",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(Banknote, { className: "w-4 h-4 text-[#0f5c46] dark:text-[#36c18b]" }), /* @__PURE__ */ import_jsx_runtime.jsxs("span", { children: [
										ta(lang, "revenueLabel"),
										" (",
										currentMonthKey,
										")"
									] })]
								}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "font-mono-num text-2xl font-bold text-[#0f5c46] dark:text-[#36c18b] mt-1.5 ltr-num",
									children: formatMoney(finance.revenue)
								})]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "rounded-3xl border border-[#dfe5e0] dark:border-[#232d28] bg-white dark:bg-[#131916] p-5 shadow-xs",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
									className: "text-xs font-semibold text-[#5b665f] dark:text-[#a9b5ae] flex items-center gap-1.5",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(Wallet, { className: "w-4 h-4 text-[#b92b27] dark:text-[#f27c75]" }), /* @__PURE__ */ import_jsx_runtime.jsxs("span", { children: [
										ta(lang, "expensesTotal"),
										" (",
										currentMonthKey,
										")"
									] })]
								}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "font-mono-num text-2xl font-bold text-[#b92b27] dark:text-[#f27c75] mt-1.5 ltr-num",
									children: formatMoney(finance.expenses)
								})]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "rounded-3xl border border-[#e3d4b5] dark:border-[#4b3e24] bg-[#fbf6ea] dark:bg-[#241f14] p-5 shadow-xs",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
									className: "text-xs font-semibold text-[#8c641c] dark:text-[#d8b268] flex items-center justify-between gap-2",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
										className: "inline-flex items-center gap-1.5",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx(TrendingUp, { className: "w-4 h-4" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: ta(lang, "netProfit") })]
									}), /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
										className: "font-mono-num ltr-num",
										children: [finance.marginPercent, "%"]
									})]
								}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: `font-mono-num text-2xl font-bold mt-1.5 ltr-num ${finance.netProfit >= 0 ? "text-[#0a2319] dark:text-[#f5d77c]" : "text-[#b92b27] dark:text-[#f27c75]"}`,
									children: formatMoney(finance.netProfit)
								})]
							})
						]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex flex-wrap gap-2.5",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
							type: "button",
							"data-sound": "pop",
							onClick: () => {
								const csv = buildOrdersCsv(orders, metaMap, activeCurrency);
								triggerCsvDownload(`commandes-${todayISO}.csv`, csv);
							},
							className: "group fx-btn min-h-[42px] px-4 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-white dark:bg-[#131916] text-xs sm:text-sm font-semibold text-[#101613] dark:text-[#f1f4f2] hover:bg-[#ebf4f0] dark:hover:bg-[#19211d] inline-flex items-center gap-2 cursor-pointer",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(Download, { className: "w-4 h-4 text-[#0f5c46] dark:text-[#d8b268]" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: ta(lang, "exportOrdersCsv") })]
						}), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
							type: "button",
							"data-sound": "pop",
							onClick: () => {
								const csv = buildExpensesCsv(expenses, activeCurrency);
								triggerCsvDownload(`depenses-${todayISO}.csv`, csv);
							},
							className: "group fx-btn min-h-[42px] px-4 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-white dark:bg-[#131916] text-xs sm:text-sm font-semibold text-[#101613] dark:text-[#f1f4f2] hover:bg-[#ebf4f0] dark:hover:bg-[#19211d] inline-flex items-center gap-2 cursor-pointer",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(Download, { className: "w-4 h-4 text-[#a87e34] dark:text-[#d8b268]" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: ta(lang, "exportExpensesCsv") })]
						})]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "grid grid-cols-1 lg:grid-cols-12 gap-5 items-start",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("form", {
							onSubmit: handleSubmitExpense,
							className: "lg:col-span-5 rounded-3xl border border-[#dfe5e0] dark:border-[#232d28] bg-white dark:bg-[#131916] p-5 shadow-xs space-y-3",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
									className: "font-display text-base font-semibold text-[#101613] dark:text-[#f1f4f2]",
									children: ta(lang, "addExpenseBtn")
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("input", {
									type: "text",
									required: true,
									value: expLabel,
									onChange: (e) => setExpLabel(e.target.value),
									placeholder: ta(lang, "expPlaceholder"),
									className: "w-full min-h-[42px] px-3.5 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f7f9f7] dark:bg-[#0d1310] text-sm text-[#101613] dark:text-[#f1f4f2]"
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "grid grid-cols-2 gap-2.5",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("select", {
										"aria-label": ta(lang, "expCategoryLabel"),
										value: expCat,
										onChange: (e) => setExpCat(e.target.value),
										className: "w-full min-h-[42px] px-3 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f7f9f7] dark:bg-[#0d1310] text-sm text-[#101613] dark:text-[#f1f4f2]",
										children: EXPENSE_CATEGORIES.map((c) => /* @__PURE__ */ import_jsx_runtime.jsx("option", {
											value: c,
											children: ta(lang, `exp_${c}`)
										}, c))
									}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
										type: "number",
										required: true,
										min: "1",
										step: "any",
										value: expAmount,
										onChange: (e) => setExpAmount(e.target.value),
										placeholder: ta(lang, "amountPlaceholder"),
										className: "w-full min-h-[42px] px-3 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f7f9f7] dark:bg-[#0d1310] text-sm font-mono-num text-[#101613] dark:text-[#f1f4f2]"
									})]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "grid grid-cols-2 gap-2.5",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("input", {
										type: "date",
										value: expDate,
										onChange: (e) => setExpDate(e.target.value),
										className: "w-full min-h-[42px] px-3 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f7f9f7] dark:bg-[#0d1310] text-sm font-mono-num text-[#101613] dark:text-[#f1f4f2]"
									}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
										type: "text",
										value: expNote,
										onChange: (e) => setExpNote(e.target.value),
										placeholder: ta(lang, "notePlaceholder"),
										className: "w-full min-h-[42px] px-3 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f7f9f7] dark:bg-[#0d1310] text-sm text-[#101613] dark:text-[#f1f4f2]"
									})]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
									type: "submit",
									"data-sound": "coin",
									className: "fx-sheen fx-btn w-full min-h-[44px] rounded-xl bg-[#0f5c46] hover:bg-[#0b4a38] dark:bg-[#d8b268] text-white dark:text-[#0b0f0d] text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(Plus, { className: "w-4 h-4 relative z-10" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
										className: "relative z-10",
										children: ta(lang, "addExpenseBtn")
									})]
								})
							]
						}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "lg:col-span-7 rounded-3xl border border-[#dfe5e0] dark:border-[#232d28] bg-white dark:bg-[#131916] overflow-hidden shadow-xs",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "px-5 py-3.5 border-b border-[#e8ede9] dark:border-[#1e2722] flex items-center justify-between",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("h3", {
									className: "font-display text-base font-semibold text-[#101613] dark:text-[#f1f4f2]",
									children: [
										ta(lang, "expensesTotal"),
										" (",
										monthExpenses.length,
										")"
									]
								}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "text-xs font-mono-num text-[#6c7770]",
									children: currentMonthKey
								})]
							}), monthExpenses.length === 0 ? /* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "p-6 text-sm text-[#6c7770] dark:text-[#89988f] text-center",
								children: ta(lang, "noDataYet")
							}) : /* @__PURE__ */ import_jsx_runtime.jsx("ul", {
								className: "divide-y divide-[#e8ede9] dark:divide-[#1e2722]",
								children: monthExpenses.map((ex) => /* @__PURE__ */ import_jsx_runtime.jsxs("li", {
									className: "px-5 py-3 flex items-center justify-between gap-3",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "min-w-0",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "text-sm font-semibold text-[#101613] dark:text-[#f1f4f2] truncate",
											children: ex.label
										}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
											className: "text-xs text-[#6c7770] dark:text-[#89988f]",
											children: [
												ta(lang, `exp_${ex.category}`),
												" ·",
												" ",
												/* @__PURE__ */ import_jsx_runtime.jsx("span", {
													className: "font-mono-num ltr-num",
													children: formatDateDisplay(ex.date)
												}),
												ex.note ? ` · ${ex.note}` : ""
											]
										})]
									}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "flex items-center gap-2 shrink-0",
										children: [/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
											className: "font-mono-num text-sm font-bold text-[#b92b27] dark:text-[#f27c75] ltr-num",
											children: ["-", formatMoney(ex.amount)]
										}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
											type: "button",
											"data-sound": "delete",
											"aria-label": `${ta(lang, "deleteLabel")} ${ex.label}`,
											onClick: () => onDeleteExpense(ex.id),
											className: "p-1.5 rounded-lg text-[#8c9891] hover:text-[#b92b27] hover:bg-[#fdf2f2] dark:hover:bg-[#2d1616] cursor-pointer",
											children: /* @__PURE__ */ import_jsx_runtime.jsx(Trash2, { className: "w-4 h-4" })
										})]
									})]
								}, ex.id))
							})]
						})]
					})
				]
			}),
			activeTab === "stock" && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "grid grid-cols-1 lg:grid-cols-12 gap-5 items-start",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("form", {
					onSubmit: handleSubmitStock,
					className: "lg:col-span-5 rounded-3xl border border-[#dfe5e0] dark:border-[#232d28] bg-white dark:bg-[#131916] p-5 shadow-xs space-y-3",
					children: [
						/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
							className: "font-display text-base font-semibold text-[#101613] dark:text-[#f1f4f2]",
							children: ta(lang, "addStockBtn")
						}),
						/* @__PURE__ */ import_jsx_runtime.jsx("input", {
							type: "text",
							required: true,
							value: stockName,
							onChange: (e) => setStockName(e.target.value),
							placeholder: ta(lang, "stockPlaceholder"),
							className: "w-full min-h-[42px] px-3.5 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f7f9f7] dark:bg-[#0d1310] text-sm text-[#101613] dark:text-[#f1f4f2]"
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "grid grid-cols-2 gap-2.5",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("select", {
								"aria-label": ta(lang, "stockCategoryLabel"),
								value: stockCat,
								onChange: (e) => setStockCat(e.target.value),
								className: "w-full min-h-[42px] px-3 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f7f9f7] dark:bg-[#0d1310] text-sm text-[#101613] dark:text-[#f1f4f2]",
								children: STOCK_CATEGORIES.map((c) => /* @__PURE__ */ import_jsx_runtime.jsx("option", {
									value: c,
									children: ta(lang, `stockCat_${c}`)
								}, c))
							}), /* @__PURE__ */ import_jsx_runtime.jsx("select", {
								"aria-label": ta(lang, "stockUnitLabel"),
								value: stockUnit,
								onChange: (e) => setStockUnit(e.target.value),
								className: "w-full min-h-[42px] px-3 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f7f9f7] dark:bg-[#0d1310] text-sm text-[#101613] dark:text-[#f1f4f2]",
								children: STOCK_UNITS.map((u) => /* @__PURE__ */ import_jsx_runtime.jsx("option", {
									value: u,
									children: u
								}, u))
							})]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "grid grid-cols-3 gap-2",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
									className: "space-y-1 text-[11px] font-semibold text-[#5b665f]",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: ta(lang, "qtyLabel") }), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
										type: "number",
										min: "0",
										step: "any",
										value: stockQty,
										onChange: (e) => setStockQty(e.target.value),
										className: "w-full min-h-[40px] px-2.5 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f7f9f7] dark:bg-[#0d1310] text-sm font-mono-num text-[#101613] dark:text-[#f1f4f2]"
									})]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
									className: "space-y-1 text-[11px] font-semibold text-[#5b665f]",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: ta(lang, "minAlertLabel") }), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
										type: "number",
										min: "0",
										step: "any",
										value: stockMin,
										onChange: (e) => setStockMin(e.target.value),
										className: "w-full min-h-[40px] px-2.5 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f7f9f7] dark:bg-[#0d1310] text-sm font-mono-num text-[#101613] dark:text-[#f1f4f2]"
									})]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
									className: "space-y-1 text-[11px] font-semibold text-[#5b665f]",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: ta(lang, "unitCostLabel") }), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
										type: "number",
										min: "0",
										step: "any",
										value: stockCost,
										onChange: (e) => setStockCost(e.target.value),
										className: "w-full min-h-[40px] px-2.5 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f7f9f7] dark:bg-[#0d1310] text-sm font-mono-num text-[#101613] dark:text-[#f1f4f2]"
									})]
								})
							]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
							type: "submit",
							"data-sound": "success",
							className: "fx-sheen fx-btn w-full min-h-[44px] rounded-xl bg-[#0f5c46] hover:bg-[#0b4a38] dark:bg-[#d8b268] text-white dark:text-[#0b0f0d] text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(Plus, { className: "w-4 h-4 relative z-10" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
								className: "relative z-10",
								children: ta(lang, "addStockBtn")
							})]
						})
					]
				}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "lg:col-span-7 rounded-3xl border border-[#dfe5e0] dark:border-[#232d28] bg-white dark:bg-[#131916] overflow-hidden shadow-xs",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "px-5 py-3.5 border-b border-[#e8ede9] dark:border-[#1e2722] flex items-center justify-between gap-2",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("h3", {
							className: "font-display text-base font-semibold text-[#101613] dark:text-[#f1f4f2]",
							children: [
								ta(lang, "tabStock"),
								" (",
								stockItems.length,
								")"
							]
						}), lowStockCount > 0 && /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
							className: "text-xs font-semibold text-[#b92b27] dark:text-[#f27c75] inline-flex items-center gap-1",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsx(TriangleAlert, { className: "w-3.5 h-3.5" }),
								lowStockCount,
								" ",
								ta(lang, "lowStockAlert")
							]
						})]
					}), stockItems.length === 0 ? /* @__PURE__ */ import_jsx_runtime.jsx("p", {
						className: "p-6 text-sm text-[#6c7770] dark:text-[#89988f] text-center",
						children: ta(lang, "noDataYet")
					}) : /* @__PURE__ */ import_jsx_runtime.jsx("ul", {
						className: "divide-y divide-[#e8ede9] dark:divide-[#1e2722]",
						children: stockItems.map((item) => {
							const low = isStockLow(item);
							return /* @__PURE__ */ import_jsx_runtime.jsxs("li", {
								className: "px-5 py-3 flex flex-wrap items-center justify-between gap-3",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "min-w-0",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
										className: "text-sm font-semibold text-[#101613] dark:text-[#f1f4f2] flex items-center gap-1.5",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
											className: "truncate",
											children: item.name
										}), low && /* @__PURE__ */ import_jsx_runtime.jsx(TriangleAlert, { className: "w-3.5 h-3.5 text-[#b92b27] dark:text-[#f27c75] shrink-0" })]
									}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
										className: "text-xs text-[#6c7770] dark:text-[#89988f]",
										children: [
											ta(lang, `stockCat_${item.category}`),
											item.unitCost > 0 ? ` · ${formatMoney(item.unitCost)}/${item.unit}` : "",
											low ? ` · ${ta(lang, "lowStockAlert")}` : ""
										]
									})]
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex items-center gap-1.5 shrink-0",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsx("button", {
											type: "button",
											"data-sound": "tap",
											"aria-label": `${ta(lang, "decreaseLabel")} ${item.name}`,
											onClick: () => onUpdateStockQty(item.id, Math.max(0, item.qty - 1)),
											className: "w-8 h-8 rounded-lg border border-[#dfe5e0] dark:border-[#2a3630] flex items-center justify-center hover:bg-[#eff3f0] dark:hover:bg-[#1e2722] cursor-pointer",
											children: /* @__PURE__ */ import_jsx_runtime.jsx(Minus, { className: "w-3.5 h-3.5" })
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
											className: `min-w-[64px] text-center font-mono-num text-sm font-bold ltr-num ${low ? "text-[#b92b27] dark:text-[#f27c75]" : "text-[#0f5c46] dark:text-[#36c18b]"}`,
											children: [
												item.qty,
												" ",
												item.unit
											]
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("button", {
											type: "button",
											"data-sound": "pop",
											"aria-label": `${ta(lang, "increaseLabel")} ${item.name}`,
											onClick: () => onUpdateStockQty(item.id, item.qty + 1),
											className: "w-8 h-8 rounded-lg border border-[#dfe5e0] dark:border-[#2a3630] flex items-center justify-center hover:bg-[#eff3f0] dark:hover:bg-[#1e2722] cursor-pointer",
											children: /* @__PURE__ */ import_jsx_runtime.jsx(Plus, { className: "w-3.5 h-3.5" })
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("button", {
											type: "button",
											"data-sound": "delete",
											"aria-label": `${ta(lang, "deleteLabel")} ${item.name}`,
											onClick: () => onDeleteStock(item.id),
											className: "ms-1 p-1.5 rounded-lg text-[#8c9891] hover:text-[#b92b27] cursor-pointer",
											children: /* @__PURE__ */ import_jsx_runtime.jsx(Trash2, { className: "w-4 h-4" })
										})
									]
								})]
							}, item.id);
						})
					})]
				})]
			}),
			activeTab === "team" && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "grid grid-cols-1 lg:grid-cols-12 gap-5 items-start",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("form", {
					onSubmit: handleSubmitAdvance,
					className: "lg:col-span-5 rounded-3xl border border-[#dfe5e0] dark:border-[#232d28] bg-white dark:bg-[#131916] p-5 shadow-xs space-y-3",
					children: [
						/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
							className: "font-display text-base font-semibold text-[#101613] dark:text-[#f1f4f2]",
							children: ta(lang, "addAdvanceBtn")
						}),
						/* @__PURE__ */ import_jsx_runtime.jsx("input", {
							type: "text",
							required: true,
							value: advWorker,
							onChange: (e) => setAdvWorker(e.target.value),
							placeholder: ta(lang, "assignedTo"),
							className: "w-full min-h-[42px] px-3.5 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f7f9f7] dark:bg-[#0d1310] text-sm text-[#101613] dark:text-[#f1f4f2]"
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "grid grid-cols-2 gap-2.5",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("input", {
								type: "number",
								required: true,
								min: "1",
								step: "any",
								value: advAmount,
								onChange: (e) => setAdvAmount(e.target.value),
								placeholder: ta(lang, "amountPlaceholder"),
								className: "w-full min-h-[42px] px-3 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f7f9f7] dark:bg-[#0d1310] text-sm font-mono-num text-[#101613] dark:text-[#f1f4f2]"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
								type: "date",
								value: advDate,
								onChange: (e) => setAdvDate(e.target.value),
								className: "w-full min-h-[42px] px-3 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f7f9f7] dark:bg-[#0d1310] text-sm font-mono-num text-[#101613] dark:text-[#f1f4f2]"
							})]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsx("input", {
							type: "text",
							value: advNote,
							onChange: (e) => setAdvNote(e.target.value),
							placeholder: ta(lang, "notePlaceholder"),
							className: "w-full min-h-[42px] px-3.5 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f7f9f7] dark:bg-[#0d1310] text-sm text-[#101613] dark:text-[#f1f4f2]"
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
							type: "submit",
							"data-sound": "coin",
							className: "fx-sheen fx-btn w-full min-h-[44px] rounded-xl bg-[#0f5c46] hover:bg-[#0b4a38] dark:bg-[#d8b268] text-white dark:text-[#0b0f0d] text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(Plus, { className: "w-4 h-4 relative z-10" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
								className: "relative z-10",
								children: ta(lang, "addAdvanceBtn")
							})]
						})
					]
				}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "lg:col-span-7 space-y-5",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "rounded-3xl border border-[#dfe5e0] dark:border-[#232d28] bg-white dark:bg-[#131916] overflow-hidden shadow-xs",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx("div", {
							className: "px-5 py-3.5 border-b border-[#e8ede9] dark:border-[#1e2722]",
							children: /* @__PURE__ */ import_jsx_runtime.jsxs("h3", {
								className: "font-display text-base font-semibold text-[#101613] dark:text-[#f1f4f2]",
								children: [
									ta(lang, "tabTeam"),
									" (",
									payroll.length,
									")"
								]
							})
						}), payroll.length === 0 ? /* @__PURE__ */ import_jsx_runtime.jsx("p", {
							className: "p-6 text-sm text-[#6c7770] dark:text-[#89988f] text-center",
							children: ta(lang, "noDataYet")
						}) : /* @__PURE__ */ import_jsx_runtime.jsx("ul", {
							className: "divide-y divide-[#e8ede9] dark:divide-[#1e2722]",
							children: payroll.map((w) => /* @__PURE__ */ import_jsx_runtime.jsxs("li", {
								className: "px-5 py-3.5 flex flex-wrap items-center justify-between gap-3",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "min-w-0",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "text-sm font-bold text-[#101613] dark:text-[#f1f4f2]",
										children: w.workerName
									}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
										className: "text-xs text-[#6c7770] dark:text-[#89988f]",
										children: [
											w.activeOrders,
											" ",
											ta(lang, "ordersActiveShort"),
											" · ",
											w.doneOrders,
											" ",
											ta(lang, "ordersDoneShort"),
											" ·",
											" ",
											/* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: "font-mono-num ltr-num",
												children: formatMoney(w.totalEarned)
											}),
											w.totalAdvances > 0 ? ` (− ${formatMoney(w.totalAdvances)})` : ""
										]
									})]
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "text-end shrink-0",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "text-[11px] font-medium text-[#6c7770]",
										children: ta(lang, "balanceDueWorker")
									}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "font-mono-num text-base font-bold text-[#0f5c46] dark:text-[#d8b268] ltr-num",
										children: formatMoney(w.balanceDue)
									})]
								})]
							}, w.workerName))
						})]
					}), advances.length > 0 && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "rounded-3xl border border-[#dfe5e0] dark:border-[#232d28] bg-white dark:bg-[#131916] overflow-hidden shadow-xs",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx("div", {
							className: "px-5 py-3 border-b border-[#e8ede9] dark:border-[#1e2722]",
							children: /* @__PURE__ */ import_jsx_runtime.jsxs("h4", {
								className: "text-xs font-bold text-[#4e5953] dark:text-[#a9b5ae]",
								children: [
									ta(lang, "advancesTitle"),
									" (",
									advances.length,
									")"
								]
							})
						}), /* @__PURE__ */ import_jsx_runtime.jsx("ul", {
							className: "divide-y divide-[#e8ede9] dark:divide-[#1e2722]",
							children: advances.slice().sort((a, b) => b.date.localeCompare(a.date)).map((a) => /* @__PURE__ */ import_jsx_runtime.jsxs("li", {
								className: "px-5 py-2.5 flex items-center justify-between gap-2 text-sm",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "min-w-0 flex flex-wrap items-center gap-x-2 gap-y-0.5",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsx("span", {
											className: "font-semibold text-[#101613] dark:text-[#f1f4f2]",
											children: a.workerName
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("span", {
											className: "text-xs text-[#6c7770] font-mono-num ltr-num",
											children: formatDateDisplay(a.date)
										}),
										a.note && /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
											className: "text-xs text-[#6c7770]",
											children: ["· ", a.note]
										})
									]
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex items-center gap-2 shrink-0",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
										className: "font-mono-num font-bold text-[#8c641c] dark:text-[#d8b268] ltr-num",
										children: formatMoney(a.amount)
									}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
										type: "button",
										"data-sound": "delete",
										"aria-label": `${ta(lang, "deleteLabel")} ${a.workerName}`,
										onClick: () => onDeleteAdvance(a.id),
										className: "p-1.5 rounded-lg text-[#8c9891] hover:text-[#b92b27] cursor-pointer",
										children: /* @__PURE__ */ import_jsx_runtime.jsx(Trash2, { className: "w-3.5 h-3.5" })
									})]
								})]
							}, a.id))
						})]
					})]
				})]
			})
		]
	});
}
export { AtelierToolsView };
