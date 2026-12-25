import { n as __toESM } from "./rolldown-runtime-C78Zp_UF.js";
import { A as Share2, It as Check, P as Search, Rt as Camera, S as Sparkles, St as Download, Zt as require_react, ct as LoaderCircle, g as Trash2, gt as FolderHeart, ht as Globe, pt as ImagePlus, t as X, yt as ExternalLink } from "./vendor-icons-CH3NcIQw.js";
import { i as shareModelImage, k as apiFetch, l as isSafeImageDataUrl, n as filterSavedModels, o as tf, r as inferModelCategoryFromHabit, t as compressImageFileToDataUrl } from "./index-B3oA5mrW.js";
import { t as require_jsx_runtime } from "./vendor-react-GcDMGQRk.js";
// src/assets/images/model_grand_boubou_1798188287141.jpg
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
// src/utils/modelRealPhotos.ts
/**
* Client-only module importing the real photorealistic editorial lookbook models
* bundled cleanly by Vite. NEVER import this file from server.ts.
*/
var REAL_LOOKBOOK_MODELS = [
	{
		id: "real-grand-boubou",
		label: "Grand Boubou / Agbada brodé",
		styleTags: [
			"africain",
			"homme",
			"mariage"
		],
		categoryId: "traditionnel",
		origin: "Afrique de l’Ouest",
		fabricHint: "Bazin riche & broderie dorée",
		imageUrl: "/assets/model_grand_boubou_1798188287141-BjegDsWL.jpg",
		keywords: [
			"boubou",
			"agbada",
			"bazin",
			"brode",
			"traditionnel",
			"ceremonie",
			"homme",
			"senegal",
			"mali",
			"nigeria"
		]
	},
	{
		id: "real-robe-sirene-wax",
		label: "Robe sirène en pagne wax",
		styleTags: [
			"africain",
			"tendance",
			"femme"
		],
		categoryId: "femme",
		origin: "Africain moderne",
		fabricHint: "Pagne Ankara / Wax",
		imageUrl: "/assets/model_robe_sirene_wax_1798188283228-D_P3avdT.jpg",
		keywords: [
			"robe",
			"sirene",
			"wax",
			"ankara",
			"pagne",
			"soiree",
			"gala",
			"femme",
			"moderne",
			"tendance"
		]
	},
	{
		id: "real-kaba-traditionnel",
		label: "Kaba Ngondo / Boubou papillon",
		styleTags: [
			"africain",
			"femme",
			"mariage"
		],
		categoryId: "traditionnel",
		origin: "Cameroun & Afrique",
		fabricHint: "Bazin bleu royal & dentelle",
		imageUrl: "/assets/model_kaba_traditionnel_1798188287031-CdT2Je6-.jpg",
		keywords: [
			"kaba",
			"ngondo",
			"boubou",
			"papillon",
			"dentelle",
			"gele",
			"foulard",
			"sawa",
			"cameroun",
			"femme"
		]
	},
	{
		id: "real-costume-europeen",
		label: "Costume européen 3 pièces",
		styleTags: [
			"europeen",
			"tendance",
			"homme",
			"mariage"
		],
		categoryId: "homme",
		origin: "Européen classique",
		fabricHint: "Laine fine marine & gilet",
		imageUrl: "/assets/model_costume_europeen_1798188286187-BjI2HI92.jpg",
		keywords: [
			"costume",
			"europeen",
			"3 pieces",
			"veste",
			"gilet",
			"pantalon",
			"smoking",
			"bureau",
			"mariage",
			"homme"
		]
	},
	{
		id: "real-tailleur-femme",
		label: "Tailleur pantalon blazer chic",
		styleTags: [
			"europeen",
			"tendance",
			"femme"
		],
		categoryId: "femme",
		origin: "Européen moderne",
		fabricHint: "Gabardine vert forêt & soie",
		imageUrl: "/assets/model_tailleur_femme_1798188288227-DkpZ9boQ.jpg",
		keywords: [
			"tailleur",
			"blazer",
			"veste",
			"pantalon",
			"europeen",
			"chic",
			"bureau",
			"moderne",
			"femme",
			"tendance"
		]
	},
	{
		id: "real-mariage-dot",
		label: "Couple Mariage & Dot assorti",
		styleTags: [
			"africain",
			"mariage",
			"tendance",
			"femme",
			"homme"
		],
		categoryId: "ceremonie",
		origin: "Cérémonie & Dot",
		fabricHint: "Dentelle ivoire & senator brodé",
		imageUrl: "/assets/model_mariage_dot_1798188287118-C6GR9DO9.jpg",
		keywords: [
			"mariage",
			"mariee",
			"dot",
			"couple",
			"assorti",
			"coutumier",
			"dentelle",
			"senator",
			"kaftan",
			"ceremonie"
		]
	}
];
/**
* Loads a same-origin image URL (e.g. bundled Vite asset) and compresses it into
* a lightweight JPEG dataUrl suitable for orders.model_photo and social sharing.
*/
async function loadImageUrlToDataUrl(imageUrl, maxSide = 560, quality = .78) {
	const img = await new Promise((resolve, reject) => {
		const el = new Image();
		el.crossOrigin = "anonymous";
		el.referrerPolicy = "no-referrer";
		el.onload = () => resolve(el);
		el.onerror = () => reject(/* @__PURE__ */ new Error("image_load_failed"));
		el.src = imageUrl;
	});
	const w = img.naturalWidth || img.width || 420;
	const h = img.naturalHeight || img.height || 560;
	const scale = Math.min(1, maxSide / Math.max(w, h));
	const canvas = document.createElement("canvas");
	canvas.width = Math.max(1, Math.round(w * scale));
	canvas.height = Math.max(1, Math.round(h * scale));
	const ctx = canvas.getContext("2d");
	if (!ctx) throw new Error("canvas_unavailable");
	ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
	return canvas.toDataURL("image/jpeg", quality);
}
// src/utils/modelWebSearch.ts
/**
* Real Internet Model Search helpers (shared pure logic + SSRF host allowlist).
* Safe to import from both client components and server.ts (no binary/image imports).
*/
var MODEL_WEB_STYLES = [
	{
		id: "all",
		label: "Tous"
	},
	{
		id: "africain",
		label: "Africain"
	},
	{
		id: "europeen",
		label: "Européen"
	},
	{
		id: "tendance",
		label: "Tendance"
	},
	{
		id: "mariage",
		label: "Mariage & Dot"
	},
	{
		id: "homme",
		label: "Homme"
	},
	{
		id: "femme",
		label: "Femme"
	},
	{
		id: "enfant",
		label: "Enfant"
	}
];
var MODEL_WEB_QUICK_SEARCHES = [
	{
		id: "q-boubou",
		label: "Grand Boubou",
		query: "boubou african fashion",
		style: "africain"
	},
	{
		id: "q-agbada",
		label: "Agbada royal",
		query: "agbada",
		style: "africain"
	},
	{
		id: "q-dashiki",
		label: "Dashiki / Wax",
		query: "dashiki",
		style: "africain"
	},
	{
		id: "q-kaftan",
		label: "Kaftan / Caftan",
		query: "caftan fashion",
		style: "africain"
	},
	{
		id: "q-kente",
		label: "Tenue Kente",
		query: "kente cloth fashion",
		style: "africain"
	},
	{
		id: "q-abaya",
		label: "Abaya moderne",
		query: "abaya fashion",
		style: "africain"
	},
	{
		id: "q-suit",
		label: "Costume européen",
		query: "tailored suit fashion",
		style: "europeen"
	},
	{
		id: "q-blazer",
		label: "Tailleur / Blazer",
		query: "women blazer fashion",
		style: "europeen"
	},
	{
		id: "q-evening",
		label: "Robe de soirée",
		query: "evening gown fashion dress",
		style: "tendance"
	},
	{
		id: "q-wedding",
		label: "Robe de mariée",
		query: "wedding dress bride fashion",
		style: "mariage"
	},
	{
		id: "q-african-wed",
		label: "Mariage africain",
		query: "african traditional wedding",
		style: "mariage"
	},
	{
		id: "q-kids",
		label: "Tenue enfant",
		query: "african child traditional dress",
		style: "enfant"
	}
];
function normalizeWebText(value) {
	return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
}
function filterRealPhotoModels(items, query, style = "all") {
	const q = normalizeWebText(query);
	const terms = q ? q.split(/\s+/).filter(Boolean) : [];
	return items.filter((item) => {
		if (style !== "all" && !item.styleTags.includes(style)) return false;
		if (terms.length === 0) return true;
		const hay = normalizeWebText([
			item.label,
			item.origin,
			item.fabricHint,
			...item.styleTags,
			...item.keywords
		].join(" "));
		return terms.every((t) => hay.includes(t));
	});
}
function buildExternalInspirationLinks(rawQuery) {
	const q = rawQuery.trim() || "modele couture africaine moderne";
	const encoded = encodeURIComponent(q);
	return [
		{
			id: "pinterest",
			label: "Pinterest",
			href: `https://www.pinterest.com/search/pins/?q=${encoded}`
		},
		{
			id: "google",
			label: "Google Images",
			href: `https://www.google.com/search?tbm=isch&q=${encoded}`
		},
		{
			id: "pexels",
			label: "Pexels",
			href: `https://www.pexels.com/search/${encoded}/`
		},
		{
			id: "unsplash",
			label: "Unsplash",
			href: `https://unsplash.com/s/photos/${encoded}`
		}
	];
}
async function searchRealWebModels(query, style = "all") {
	const params = new URLSearchParams();
	if (query.trim()) params.set("q", query.trim());
	if (style !== "all") params.set("style", style);
	const res = await apiFetch(`/api/models/search?${params.toString()}`);
	if (!res.ok) throw new Error("search_failed");
	return await res.json();
}
async function importWebModelImage(url) {
	const res = await apiFetch("/api/models/import", {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({ url })
	});
	if (!res.ok) throw new Error("import_failed");
	const data = await res.json();
	if (!data.dataUrl) throw new Error("empty_data_url");
	return data.dataUrl;
}
// src/components/ModelCatalogModal.tsx
var import_jsx_runtime = require_jsx_runtime();
var LOOKBOOK_LABEL_KEY = {
	"real-grand-boubou": "lookbook_grand_boubou",
	"real-robe-sirene-wax": "lookbook_robe_sirene",
	"real-kaba-traditionnel": "lookbook_kaba",
	"real-costume-europeen": "lookbook_costume_euro",
	"real-tailleur-femme": "lookbook_tailleur_femme",
	"real-mariage-dot": "lookbook_mariage_dot"
};
var LOOKBOOK_ORIGIN_KEY = {
	"real-grand-boubou": "origin_west_africa",
	"real-robe-sirene-wax": "origin_modern_africa",
	"real-kaba-traditionnel": "origin_cameroon",
	"real-costume-europeen": "origin_classic_euro",
	"real-tailleur-femme": "origin_modern_euro",
	"real-mariage-dot": "origin_ceremony"
};
var LOOKBOOK_FABRIC_KEY = {
	"real-grand-boubou": "fabric_bazin_gold",
	"real-robe-sirene-wax": "fabric_ankara_wax",
	"real-kaba-traditionnel": "fabric_bazin_lace",
	"real-costume-europeen": "fabric_navy_wool",
	"real-tailleur-femme": "fabric_gabardine_silk",
	"real-mariage-dot": "fabric_ivory_lace"
};
function getDateLocale(lang) {
	if (lang === "en" || lang === "pcm") return "en-US";
	if (lang === "ar") return "ar";
	if (lang === "es") return "es-ES";
	if (lang === "de") return "de-DE";
	if (lang === "zh") return "zh-CN";
	return "fr-FR";
}
function mapWebStyleToBankCategory(style, fallbackText) {
	if (style === "mariage") return "ceremonie";
	if (style === "enfant") return "enfant";
	if (style === "homme" || style === "europeen") return "homme";
	if (style === "africain") return "traditionnel";
	return inferModelCategoryFromHabit(fallbackText);
}
async function compressDataUrl(rawDataUrl, maxSide = 560, quality = .78) {
	try {
		return await loadImageUrlToDataUrl(rawDataUrl, maxSide, quality);
	} catch {
		return rawDataUrl;
	}
}
function ModelCatalogModal({ lang, open, habitHint, savedModels, onClose, onSelectModel, onSaveCapturedModel, onDeleteSavedModel }) {
	const [tab, setTab] = import_react.useState("real");
	const [search, setSearch] = import_react.useState("");
	const [styleFilter, setStyleFilter] = import_react.useState("all");
	const [busyId, setBusyId] = import_react.useState(null);
	const [statusMsg, setStatusMsg] = import_react.useState(null);
	const [webResults, setWebResults] = import_react.useState([]);
	const [webLoading, setWebLoading] = import_react.useState(false);
	const [webSearchedOnce, setWebSearchedOnce] = import_react.useState(false);
	const [webRateLimited, setWebRateLimited] = import_react.useState(false);
	const [webError, setWebError] = import_react.useState(null);
	const [failedImgIds, setFailedImgIds] = import_react.useState({});
	const realModels = import_react.useMemo(() => filterRealPhotoModels(REAL_LOOKBOOK_MODELS, search, styleFilter), [search, styleFilter]);
	const bankItems = import_react.useMemo(() => {
		return filterSavedModels(savedModels, search, styleFilter === "mariage" ? "ceremonie" : styleFilter === "enfant" ? "enfant" : styleFilter === "homme" ? "homme" : styleFilter === "femme" ? "femme" : styleFilter === "africain" ? "traditionnel" : "all");
	}, [
		savedModels,
		search,
		styleFilter
	]);
	const externalLinks = import_react.useMemo(() => buildExternalInspirationLinks(search.trim() || habitHint.trim() || "modele couture africaine moderne"), [search, habitHint]);
	const runWebSearch = async (queryText, style) => {
		setWebLoading(true);
		setWebError(null);
		setWebRateLimited(false);
		setWebSearchedOnce(true);
		try {
			const data = await searchRealWebModels(queryText, style);
			setWebResults(Array.isArray(data.items) ? data.items : []);
			setWebRateLimited(Boolean(data.rateLimited));
		} catch {
			setWebError(tf(lang, "webErrorMsg"));
			setWebResults([]);
		} finally {
			setWebLoading(false);
		}
	};
	import_react.useEffect(() => {
		if (open && tab === "internet" && !webSearchedOnce && !webLoading) runWebSearch(search.trim() || habitHint.trim(), styleFilter);
	}, [open, tab]);
	if (!open) return null;
	const showTempStatus = (msg) => {
		setStatusMsg(msg);
		window.setTimeout(() => setStatusMsg((prev) => prev === msg ? null : prev), 2800);
	};
	const handleFileCapture = async (e, source) => {
		const file = e.target.files?.[0];
		e.target.value = "";
		if (!file) return;
		setBusyId("capture");
		try {
			const dataUrl = await compressImageFileToDataUrl(file, 560, .78);
			if (!dataUrl || !isSafeImageDataUrl(dataUrl)) {
				showTempStatus(tf(lang, "invalidImageMsg"));
				return;
			}
			const label = habitHint.trim() || `${tf(lang, "modelDefaultLabel")} ${(/* @__PURE__ */ new Date()).toLocaleDateString(getDateLocale(lang))}`;
			await onSaveCapturedModel({
				label,
				categoryId: inferModelCategoryFromHabit(habitHint),
				imageDataUrl: dataUrl
			});
			onSelectModel(dataUrl, label);
			showTempStatus(source === "camera" ? tf(lang, "autoSavedBank") : tf(lang, "addedToBank"));
			onClose();
		} finally {
			setBusyId(null);
		}
	};
	const getLookbookLabel = (model) => {
		const key = LOOKBOOK_LABEL_KEY[model.id];
		return key ? tf(lang, key) : model.label;
	};
	const getLookbookOrigin = (model) => {
		const key = LOOKBOOK_ORIGIN_KEY[model.id];
		return key ? tf(lang, key) : model.origin;
	};
	const getLookbookFabric = (model) => {
		const key = LOOKBOOK_FABRIC_KEY[model.id];
		return key ? tf(lang, key) : model.fabricHint;
	};
	const handlePickRealLookbook = async (model) => {
		setBusyId(model.id);
		try {
			onSelectModel(await loadImageUrlToDataUrl(model.imageUrl, 560, .78), getLookbookLabel(model));
			onClose();
		} catch {
			showTempStatus(tf(lang, "prepareErrorMsg"));
		} finally {
			setBusyId(null);
		}
	};
	const handleShareRealLookbook = async (model, target) => {
		setBusyId(`share-${model.id}`);
		try {
			const dataUrl = await loadImageUrlToDataUrl(model.imageUrl, 560, .8);
			if (await shareModelImage(dataUrl, getLookbookLabel(model), target) === "downloaded") showTempStatus(tf(lang, "downloadedReadyMsg"));
		} finally {
			setBusyId(null);
		}
	};
	const handleImportWebResult = async (item, mode) => {
		setBusyId(`web-${item.id}`);
		try {
			const compressed = await compressDataUrl(await importWebModelImage(item.fullUrl || item.thumbUrl), 560, .78);
			if (!isSafeImageDataUrl(compressed)) {
				showTempStatus(tf(lang, "importInvalidMsg"));
				return;
			}
			if (mode === "share") {
				if (await shareModelImage(compressed, item.title, "native") === "downloaded") showTempStatus(tf(lang, "downloadedReadyMsg"));
				return;
			}
			const bankCat = mapWebStyleToBankCategory(styleFilter, item.title);
			await onSaveCapturedModel({
				label: item.title,
				categoryId: bankCat,
				imageDataUrl: compressed
			});
			if (mode === "save") {
				showTempStatus(tf(lang, "savedToBankMsg"));
				return;
			}
			onSelectModel(compressed, item.title);
			onClose();
		} catch {
			showTempStatus(tf(lang, "importErrorMsg"));
		} finally {
			setBusyId(null);
		}
	};
	const handleShareSaved = async (item, target) => {
		if (await shareModelImage(item.imageDataUrl, item.label, target) === "downloaded") showTempStatus(tf(lang, "downloadedReadyMsg"));
	};
	const visibleWebResults = webResults.filter((r) => !failedImgIds[r.id]);
	return /* @__PURE__ */ import_jsx_runtime.jsx("div", {
		className: "fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-[#061710]/75 backdrop-blur-[3px] p-0 sm:p-4",
		role: "dialog",
		"aria-modal": "true",
		"aria-label": tf(lang, "catalogTitle"),
		onClick: (e) => {
			if (e.target === e.currentTarget) onClose();
		},
		children: /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
			className: "w-full max-w-4xl max-h-[92dvh] flex flex-col bg-white dark:bg-[#121916] text-[#101613] dark:text-[#f1f4f2] rounded-t-3xl sm:rounded-3xl border border-[#dfe5e0] dark:border-[#232d28] shadow-2xl overflow-hidden",
			children: [
				/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "flex items-center justify-between gap-3 px-4 sm:px-6 h-16 bg-gradient-to-r from-[#093826] via-[#0d4a33] to-[#093826] text-white shrink-0",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "min-w-0",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
							className: "text-base sm:text-lg font-bold font-display truncate",
							children: tf(lang, "catalogTitle")
						}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
							className: "text-[11px] text-white/75 truncate",
							children: tf(lang, "catalogSubtitle")
						})]
					}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
						type: "button",
						onClick: onClose,
						"aria-label": tf(lang, "closeCatalogAria"),
						className: "min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-white/90 hover:bg-white/15 cursor-pointer",
						children: /* @__PURE__ */ import_jsx_runtime.jsx(X, { className: "w-5 h-5" })
					})]
				}),
				/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "px-4 sm:px-6 py-3.5 border-b border-[#e8ede9] dark:border-[#1f2924] bg-[#f7f9f7] dark:bg-[#0d1310] space-y-3 shrink-0",
					children: [
						/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex flex-wrap items-center gap-2",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "inline-flex max-w-full overflow-x-auto p-1 rounded-xl bg-[#e7ede9] dark:bg-[#17201b] border border-[#d6ddd8] dark:border-[#26322c]",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
										type: "button",
										onClick: () => setTab("real"),
										className: `px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${tab === "real" ? "bg-white dark:bg-[#0f5c46] text-[#0f5c46] dark:text-white shadow-xs" : "text-[#4e5d56] dark:text-[#a9b5ae]"}`,
										children: [/* @__PURE__ */ import_jsx_runtime.jsx(Sparkles, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: tf(lang, "tabRealModels", { count: realModels.length }) })]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
										type: "button",
										onClick: () => setTab("internet"),
										className: `px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${tab === "internet" ? "bg-white dark:bg-[#0f5c46] text-[#0f5c46] dark:text-white shadow-xs" : "text-[#4e5d56] dark:text-[#a9b5ae]"}`,
										children: [/* @__PURE__ */ import_jsx_runtime.jsx(Globe, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: tf(lang, "tabInternet") })]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
										type: "button",
										onClick: () => setTab("bank"),
										className: `px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${tab === "bank" ? "bg-white dark:bg-[#0f5c46] text-[#0f5c46] dark:text-white shadow-xs" : "text-[#4e5d56] dark:text-[#a9b5ae]"}`,
										children: [/* @__PURE__ */ import_jsx_runtime.jsx(FolderHeart, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: tf(lang, "tabMyBank", { count: savedModels.length }) })]
									})
								]
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex items-center gap-2 w-full sm:w-auto sm:ms-auto",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
									className: "flex-1 sm:flex-none justify-center min-h-[36px] px-3 py-1.5 rounded-xl bg-[#0f5c46] hover:bg-[#127055] dark:bg-[#d8b268] dark:hover:bg-[#e3c27f] text-white dark:text-[#0b0f0d] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsx(Camera, { className: "w-3.5 h-3.5" }),
										/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: busyId === "capture" ? tf(lang, "savingBtn") : tf(lang, "capturePhotoBtn") }),
										/* @__PURE__ */ import_jsx_runtime.jsx("input", {
											type: "file",
											accept: "image/*",
											capture: "environment",
											onChange: (e) => void handleFileCapture(e, "camera"),
											className: "sr-only"
										})
									]
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("label", {
									className: "flex-1 sm:flex-none justify-center min-h-[36px] px-3 py-1.5 rounded-xl border border-[#cfd8d2] dark:border-[#2d3b34] bg-white dark:bg-[#161e1a] text-xs font-semibold text-[#101613] dark:text-[#f1f4f2] hover:bg-[#ebf4f0] dark:hover:bg-[#1b2923] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsx(ImagePlus, { className: "w-3.5 h-3.5 text-[#0f5c46] dark:text-[#d8b268]" }),
										/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: tf(lang, "galleryBtn") }),
										/* @__PURE__ */ import_jsx_runtime.jsx("input", {
											type: "file",
											accept: "image/*",
											onChange: (e) => void handleFileCapture(e, "gallery"),
											className: "sr-only"
										})
									]
								})]
							})]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("form", {
							onSubmit: (e) => {
								e.preventDefault();
								setTab("internet");
								runWebSearch(search, styleFilter);
							},
							className: "flex flex-col gap-2",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex items-center gap-2 w-full min-w-0",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "relative flex-1 min-w-0",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(Search, { className: "w-4 h-4 text-[#6d7a73] absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" }), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
										type: "text",
										value: search,
										onChange: (e) => setSearch(e.target.value),
										placeholder: tf(lang, "searchModelsPlaceholder"),
										className: "w-full min-h-[40px] ps-9 pe-3 py-1.5 rounded-xl border border-[#d6ddd8] dark:border-[#2a3630] bg-white dark:bg-[#141c18] text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#0f5c46] dark:focus:ring-[#d8b268]"
									})]
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
									type: "submit",
									className: "min-h-[40px] px-3.5 rounded-xl bg-[#0f5c46] hover:bg-[#127055] dark:bg-[#d8b268] text-white dark:text-[#0b0f0d] text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(Globe, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: tf(lang, "searchBtn") })]
								})]
							}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
								className: "flex items-center gap-1.5 overflow-x-auto sm:flex-wrap pb-0.5",
								children: MODEL_WEB_STYLES.map((st) => /* @__PURE__ */ import_jsx_runtime.jsx("button", {
									type: "button",
									onClick: () => {
										setStyleFilter(st.id);
										if (tab === "internet") runWebSearch(search, st.id);
									},
									className: `px-2.5 py-1.5 rounded-lg text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${styleFilter === st.id ? "bg-[#0f5c46] text-white dark:bg-[#d8b268] dark:text-[#0b0f0d]" : "bg-white dark:bg-[#18211c] text-[#4e5d56] dark:text-[#a9b5ae] border border-[#dce3de] dark:border-[#26322c]"}`,
									children: tf(lang, `style_${st.id}`)
								}, st.id))
							})]
						}),
						statusMsg && /* @__PURE__ */ import_jsx_runtime.jsx("p", {
							className: "text-xs font-semibold text-[#0f5c46] dark:text-[#4dd09a]",
							children: statusMsg
						})
					]
				}),
				/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "flex-1 overflow-y-auto p-4 sm:p-5 space-y-5",
					children: [
						tab === "real" && /* @__PURE__ */ import_jsx_runtime.jsxs(import_jsx_runtime.Fragment, { children: [realModels.length === 0 ? /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "py-8 text-center space-y-3",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "text-sm text-[#4e5d56] dark:text-[#a9b5ae]",
								children: tf(lang, "noLookbookMatch", { query: search || tf(lang, `style_${styleFilter}`) })
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
								type: "button",
								onClick: () => {
									setTab("internet");
									runWebSearch(search, styleFilter);
								},
								className: "min-h-[38px] px-4 rounded-xl bg-[#0f5c46] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx(Globe, { className: "w-4 h-4" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: tf(lang, "searchInternetBtn") })]
							})]
						}) : /* @__PURE__ */ import_jsx_runtime.jsx("div", {
							className: "grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4",
							children: realModels.map((model) => {
								const isBusy = busyId === model.id || busyId === `share-${model.id}`;
								const label = getLookbookLabel(model);
								const origin = getLookbookOrigin(model);
								const fabricHint = getLookbookFabric(model);
								return /* @__PURE__ */ import_jsx_runtime.jsxs("article", {
									className: "rounded-2xl border border-[#dfe5e0] dark:border-[#25312b] bg-[#f9fbf9] dark:bg-[#151d19] overflow-hidden flex flex-col shadow-xs",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
										type: "button",
										onClick: () => void handlePickRealLookbook(model),
										disabled: isBusy,
										className: "group relative aspect-[3/4] w-full bg-[#e9eeea] dark:bg-[#1b241f] overflow-hidden cursor-pointer",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("img", {
											src: model.imageUrl,
											alt: label,
											referrerPolicy: "no-referrer",
											className: "w-full h-full object-cover object-top transition-transform duration-300 group-hover:scale-[1.04]"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
											className: "absolute top-2 start-2 px-2 py-0.5 rounded-md bg-[#093826]/85 text-white text-[10px] font-bold backdrop-blur-[2px]",
											children: origin
										})]
									}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "p-2.5 sm:p-3 flex flex-col gap-2 flex-1",
										children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "min-w-0",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("h4", {
												className: "text-xs sm:text-sm font-bold leading-snug line-clamp-2",
												children: label
											}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
												className: "text-[10px] sm:text-[11px] text-[#6d7a73] dark:text-[#89988f] truncate mt-0.5",
												children: fabricHint
											})]
										}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "mt-auto flex items-center gap-1.5",
											children: [/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
												type: "button",
												onClick: () => void handlePickRealLookbook(model),
												disabled: isBusy,
												className: "flex-1 min-h-[34px] px-2 rounded-lg bg-[#0f5c46] hover:bg-[#127055] dark:bg-[#d8b268] text-white dark:text-[#0b0f0d] text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-60",
												children: [isBusy ? /* @__PURE__ */ import_jsx_runtime.jsx(LoaderCircle, { className: "w-3.5 h-3.5 animate-spin" }) : /* @__PURE__ */ import_jsx_runtime.jsx(Check, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: tf(lang, "chooseBtn") })]
											}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
												type: "button",
												onClick: () => void handleShareRealLookbook(model, "native"),
												"aria-label": tf(lang, "shareAria", { name: label }),
												title: tf(lang, "shareModelTitle"),
												className: "min-h-[34px] w-8 rounded-lg border border-[#d6ddd8] dark:border-[#2a3630] bg-white dark:bg-[#18211c] flex items-center justify-center text-[#0f5c46] dark:text-[#d8b268] hover:bg-[#ebf4f0] dark:hover:bg-[#1f2d26] cursor-pointer",
												children: /* @__PURE__ */ import_jsx_runtime.jsx(Share2, { className: "w-3.5 h-3.5" })
											})]
										})]
									})]
								}, model.id);
							})
						}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "rounded-2xl border border-[#d8e5de] dark:border-[#23322b] bg-[#f2f7f4] dark:bg-[#141f1a] p-3.5 sm:p-4 space-y-3",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex flex-wrap items-center justify-between gap-2",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("h4", {
									className: "text-xs sm:text-sm font-bold text-[#0f5c46] dark:text-[#d8b268]",
									children: tf(lang, "exploreMoreTitle")
								}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-[11px] text-[#55645c] dark:text-[#98a89f]",
									children: tf(lang, "exploreMoreSubtitle")
								})] }), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
									type: "button",
									onClick: () => {
										setTab("internet");
										runWebSearch(search || habitHint, styleFilter);
									},
									className: "min-h-[34px] px-3 rounded-lg bg-[#0f5c46] hover:bg-[#127055] dark:bg-[#d8b268] text-white dark:text-[#0b0f0d] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(Globe, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: tf(lang, "openSearchBtn") })]
								})]
							}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
								className: "flex flex-wrap items-center gap-1.5",
								children: MODEL_WEB_QUICK_SEARCHES.slice(0, 8).map((chip) => {
									const chipLabel = tf(lang, `chip_${chip.id.replace(/-/g, "_")}`);
									return /* @__PURE__ */ import_jsx_runtime.jsx("button", {
										type: "button",
										onClick: () => {
											setSearch(chipLabel);
											setStyleFilter(chip.style);
											setTab("internet");
											runWebSearch(chip.query, chip.style);
										},
										className: "px-2.5 py-1 rounded-lg bg-white dark:bg-[#18241e] border border-[#cfe0d7] dark:border-[#2a3b33] text-[11px] font-semibold text-[#1d342a] dark:text-[#e3ece7] hover:border-[#0f5c46] cursor-pointer",
										children: chipLabel
									}, chip.id);
								})
							})]
						})] }),
						tab === "internet" && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "space-y-4",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsx("div", {
									className: "flex items-center gap-1.5 overflow-x-auto pb-0.5",
									children: MODEL_WEB_QUICK_SEARCHES.map((chip) => {
										const chipLabel = tf(lang, `chip_${chip.id.replace(/-/g, "_")}`);
										return /* @__PURE__ */ import_jsx_runtime.jsx("button", {
											type: "button",
											onClick: () => {
												setSearch(chipLabel);
												setStyleFilter(chip.style);
												runWebSearch(chip.query, chip.style);
											},
											className: "px-2.5 py-1.5 rounded-lg bg-[#edf4f0] dark:bg-[#18241e] border border-[#d2e0d8] dark:border-[#293931] text-[11px] font-semibold text-[#0f5c46] dark:text-[#d8b268] hover:bg-[#dcebe3] whitespace-nowrap shrink-0 cursor-pointer",
											children: chipLabel
										}, chip.id);
									})
								}),
								webLoading ? /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "py-14 flex flex-col items-center justify-center gap-2.5 text-[#0f5c46] dark:text-[#d8b268]",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(LoaderCircle, { className: "w-7 h-7 animate-spin" }), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "text-xs font-semibold",
										children: tf(lang, "searchingWeb")
									})]
								}) : visibleWebResults.length > 0 ? /* @__PURE__ */ import_jsx_runtime.jsx("div", {
									className: "grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3",
									children: visibleWebResults.map((item) => {
										const isBusy = busyId === `web-${item.id}`;
										return /* @__PURE__ */ import_jsx_runtime.jsxs("article", {
											className: "rounded-2xl border border-[#dfe5e0] dark:border-[#25312b] bg-[#f9fbf9] dark:bg-[#151d19] overflow-hidden flex flex-col",
											children: [/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
												type: "button",
												onClick: () => void handleImportWebResult(item, "select"),
												disabled: isBusy,
												className: "group relative aspect-[3/4] w-full bg-[#e9eeea] dark:bg-[#1b241f] overflow-hidden cursor-pointer",
												children: [/* @__PURE__ */ import_jsx_runtime.jsx("img", {
													src: item.thumbUrl,
													alt: item.title,
													loading: "lazy",
													referrerPolicy: "no-referrer",
													onError: () => setFailedImgIds((prev) => ({
														...prev,
														[item.id]: true
													})),
													className: "w-full h-full object-cover object-top transition-transform duration-300 group-hover:scale-[1.04]"
												}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
													className: "absolute top-2 end-2 px-1.5 py-0.5 rounded-md bg-black/65 text-white text-[9px] font-semibold",
													children: item.source
												})]
											}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
												className: "p-2 flex flex-col gap-2 flex-1",
												children: [/* @__PURE__ */ import_jsx_runtime.jsx("h4", {
													className: "text-[11px] font-bold leading-snug line-clamp-2",
													children: item.title
												}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
													className: "mt-auto flex items-center gap-1",
													children: [
														/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
															type: "button",
															onClick: () => void handleImportWebResult(item, "select"),
															disabled: isBusy,
															className: "flex-1 min-h-[30px] px-1.5 rounded-lg bg-[#0f5c46] hover:bg-[#127055] dark:bg-[#d8b268] text-white dark:text-[#0b0f0d] text-[10px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-60",
															children: [isBusy ? /* @__PURE__ */ import_jsx_runtime.jsx(LoaderCircle, { className: "w-3 h-3 animate-spin" }) : /* @__PURE__ */ import_jsx_runtime.jsx(Check, { className: "w-3 h-3" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: tf(lang, "chooseBtn") })]
														}),
														/* @__PURE__ */ import_jsx_runtime.jsx("button", {
															type: "button",
															onClick: () => void handleImportWebResult(item, "save"),
															disabled: isBusy,
															"aria-label": tf(lang, "saveToBankAria", { name: item.title }),
															title: tf(lang, "saveToBankTitle"),
															className: "min-h-[30px] w-7 rounded-lg border border-[#d6ddd8] dark:border-[#2a3630] bg-white dark:bg-[#18211c] flex items-center justify-center text-[#0f5c46] dark:text-[#d8b268] cursor-pointer",
															children: /* @__PURE__ */ import_jsx_runtime.jsx(FolderHeart, { className: "w-3.5 h-3.5" })
														}),
														/* @__PURE__ */ import_jsx_runtime.jsx("button", {
															type: "button",
															onClick: () => void handleImportWebResult(item, "share"),
															disabled: isBusy,
															"aria-label": tf(lang, "shareAria", { name: item.title }),
															title: tf(lang, "shareModelAria"),
															className: "min-h-[30px] w-7 rounded-lg border border-[#d6ddd8] dark:border-[#2a3630] bg-white dark:bg-[#18211c] flex items-center justify-center text-[#4e5d56] dark:text-[#a9b5ae] cursor-pointer",
															children: /* @__PURE__ */ import_jsx_runtime.jsx(Share2, { className: "w-3.5 h-3.5" })
														})
													]
												})]
											})]
										}, item.id);
									})
								}) : /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "rounded-2xl border border-[#dfe5e0] dark:border-[#26322c] bg-[#f7f9f7] dark:bg-[#151d19] p-5 text-center space-y-2",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "text-sm font-semibold",
										children: webRateLimited ? tf(lang, "webRateLimitedTitle") : webError || tf(lang, "webNoResultsTitle")
									}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "text-xs text-[#6d7a73] dark:text-[#89988f]",
										children: tf(lang, "webFallbackHint")
									})]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "rounded-2xl border border-[#d8e5de] dark:border-[#23322b] bg-[#f2f7f4] dark:bg-[#141f1a] p-3.5 space-y-2.5",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "text-xs font-bold text-[#0f5c46] dark:text-[#d8b268]",
										children: tf(lang, "openGalleriesLabel")
									}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
										className: "flex flex-wrap gap-2",
										children: externalLinks.map((link) => /* @__PURE__ */ import_jsx_runtime.jsxs("a", {
											href: link.href,
											target: "_blank",
											rel: "noopener noreferrer",
											className: "min-h-[34px] px-3 rounded-lg bg-white dark:bg-[#18241e] border border-[#cfe0d7] dark:border-[#2a3b33] text-xs font-semibold text-[#101613] dark:text-[#f1f4f2] hover:border-[#0f5c46] inline-flex items-center gap-1.5",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: link.label }), /* @__PURE__ */ import_jsx_runtime.jsx(ExternalLink, { className: "w-3 h-3 text-[#0f5c46] dark:text-[#d8b268]" })]
										}, link.id))
									})]
								})
							]
						}),
						tab === "bank" && (bankItems.length === 0 ? /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "py-12 text-center space-y-3",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("div", {
								className: "w-12 h-12 rounded-2xl bg-[#ebf4f0] dark:bg-[#16261f] text-[#0f5c46] dark:text-[#d8b268] flex items-center justify-center mx-auto",
								children: /* @__PURE__ */ import_jsx_runtime.jsx(FolderHeart, { className: "w-6 h-6" })
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "space-y-1",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-sm font-semibold",
									children: tf(lang, "bankEmptyTitle")
								}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-xs text-[#6d7a73] dark:text-[#89988f] max-w-sm mx-auto",
									children: tf(lang, "bankEmptyHint")
								})]
							})]
						}) : /* @__PURE__ */ import_jsx_runtime.jsx("div", {
							className: "grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3",
							children: bankItems.map((item) => /* @__PURE__ */ import_jsx_runtime.jsxs("article", {
								className: "rounded-2xl border border-[#dfe5e0] dark:border-[#25312b] bg-[#f9fbf9] dark:bg-[#151d19] overflow-hidden flex flex-col",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("button", {
									type: "button",
									onClick: () => {
										onSelectModel(item.imageDataUrl, item.label);
										onClose();
									},
									className: "aspect-[3/4] w-full bg-[#eef3ef] dark:bg-[#1b241f] overflow-hidden cursor-pointer",
									children: /* @__PURE__ */ import_jsx_runtime.jsx("img", {
										src: item.imageDataUrl,
										alt: item.label,
										referrerPolicy: "no-referrer",
										className: "w-full h-full object-cover object-top"
									})
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "p-2.5 flex flex-col gap-2 flex-1",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("h4", {
										className: "text-xs font-bold leading-snug line-clamp-2",
										children: item.label
									}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "mt-auto flex items-center gap-1",
										children: [
											/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
												type: "button",
												onClick: () => {
													onSelectModel(item.imageDataUrl, item.label);
													onClose();
												},
												className: "flex-1 min-h-[30px] px-2 rounded-lg bg-[#0f5c46] hover:bg-[#127055] dark:bg-[#d8b268] text-white dark:text-[#0b0f0d] text-[11px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer",
												children: [/* @__PURE__ */ import_jsx_runtime.jsx(Check, { className: "w-3 h-3" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: tf(lang, "chooseBtn") })]
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("button", {
												type: "button",
												onClick: () => void handleShareSaved(item, "native"),
												"aria-label": tf(lang, "shareAria", { name: item.label }),
												title: tf(lang, "shareModelAria"),
												className: "min-h-[30px] w-7 rounded-lg border border-[#d6ddd8] dark:border-[#2a3630] bg-white dark:bg-[#18211c] flex items-center justify-center text-[#0f5c46] dark:text-[#d8b268] cursor-pointer",
												children: /* @__PURE__ */ import_jsx_runtime.jsx(Share2, { className: "w-3.5 h-3.5" })
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("button", {
												type: "button",
												onClick: () => void handleShareSaved(item, "download"),
												"aria-label": tf(lang, "downloadAria", { name: item.label }),
												title: tf(lang, "downloadBtn"),
												className: "min-h-[30px] w-7 rounded-lg border border-[#d6ddd8] dark:border-[#2a3630] bg-white dark:bg-[#18211c] flex items-center justify-center text-[#4e5d56] dark:text-[#a9b5ae] cursor-pointer",
												children: /* @__PURE__ */ import_jsx_runtime.jsx(Download, { className: "w-3.5 h-3.5" })
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("button", {
												type: "button",
												onClick: () => void onDeleteSavedModel(item.id),
												"aria-label": tf(lang, "deleteFromBankAria", { name: item.label }),
												title: tf(lang, "deleteFromBankAria", { name: item.label }),
												className: "min-h-[30px] w-7 rounded-lg border border-[#f2c4c2] dark:border-[#6e3030] bg-white dark:bg-[#1d1414] flex items-center justify-center text-[#b92b27] dark:text-[#f27c75] cursor-pointer",
												children: /* @__PURE__ */ import_jsx_runtime.jsx(Trash2, { className: "w-3.5 h-3.5" })
											})
										]
									})]
								})]
							}, item.id))
						}))
					]
				})
			]
		})
	});
}
export { ModelCatalogModal };
