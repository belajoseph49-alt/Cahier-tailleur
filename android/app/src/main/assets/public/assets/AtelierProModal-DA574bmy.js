import { n as __toESM } from "./rolldown-runtime-C78Zp_UF.js";
import { F as Scissors, H as Printer, I as Save, It as Check, K as PenLine, Q as MessageCircle, U as Plus, X as Mic, Zt as require_react, bt as Eraser, g as Trash2, n as Wrench, t as X, x as Square } from "./vendor-icons-CH3NcIQw.js";
import { C as getStageProgressPercent, D as resolveOrderStage, E as readMeasurementHistory, _ as computeNetOrderTotal, a as ts, c as formatMoney, d as ta, f as WORKFLOW_STAGES, k as playUiSound, l as isSafeImageDataUrl, s as formatDateDisplay, u as normalizeWhatsAppPhone, w as isSafeAudioDataUrl, x as generateTrackingCode, y as encodeCode39Bars } from "./index-DaFCxX-E.js";
import { t as require_jsx_runtime } from "./vendor-react-GcDMGQRk.js";
// src/components/AtelierProModal.tsx
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var import_jsx_runtime = require_jsx_runtime();
var PEN_COLORS = [
	"#f8fafc",
	"#d8b268",
	"#ef4444",
	"#10b981"
];
function AtelierProModal({ lang, order, meta, brandTitle, todayISO, onClose, onSaveMeta, onToggleDelivered }) {
	const [activeTab, setActiveTab] = import_react.useState("workflow");
	const [draft, setDraft] = import_react.useState({});
	const [altNote, setAltNote] = import_react.useState("");
	const [altCost, setAltCost] = import_react.useState("");
	const [recording, setRecording] = import_react.useState(false);
	const [recordError, setRecordError] = import_react.useState("");
	const [penColor, setPenColor] = import_react.useState(PEN_COLORS[1]);
	const [hasSketch, setHasSketch] = import_react.useState(false);
	const [savedToast, setSavedToast] = import_react.useState(false);
	const [saveError, setSaveError] = import_react.useState("");
	const mediaRecorderRef = import_react.useRef(null);
	const audioChunksRef = import_react.useRef([]);
	const canvasRef = import_react.useRef(null);
	const drawingRef = import_react.useRef(false);
	const lastPointRef = import_react.useRef(null);
	import_react.useEffect(() => {
		if (!order) return;
		setDraft({
			...meta,
			trackingCode: meta.trackingCode || generateTrackingCode(order.id),
			stage: resolveOrderStage(meta, order.livre),
			priority: meta.priority || "normal",
			suppliesBy: meta.suppliesBy || "client",
			alterations: meta.alterations ? [...meta.alterations] : []
		});
		setActiveTab("workflow");
		setAltNote("");
		setAltCost("");
		setRecordError("");
		setHasSketch(false);
		setSavedToast(false);
		setSaveError("");
	}, [order?.id, meta]);
	import_react.useEffect(() => {
		if (!order || activeTab !== "craft") return;
		const canvas = canvasRef.current;
		if (!canvas) return;
		const ctx = canvas.getContext("2d");
		if (!ctx) return;
		const rawSrc = draft.annotatedPhoto || order.modelPhoto || order.photo || "";
		const src = isSafeImageDataUrl(rawSrc) ? rawSrc : "";
		ctx.fillStyle = "#0f1814";
		ctx.fillRect(0, 0, canvas.width, canvas.height);
		if (!src) {
			ctx.strokeStyle = "rgba(216,178,104,0.28)";
			ctx.setLineDash([6, 6]);
			ctx.strokeRect(18, 18, canvas.width - 36, canvas.height - 36);
			ctx.setLineDash([]);
			ctx.fillStyle = "rgba(241,244,242,0.55)";
			ctx.font = "14px sans-serif";
			ctx.textAlign = "center";
			ctx.fillText(order.habit || "Atelier", canvas.width / 2, canvas.height / 2);
			return;
		}
		const img = new Image();
		img.onload = () => {
			const ratio = Math.min(canvas.width / img.width, canvas.height / img.height);
			const dw = img.width * ratio;
			const dh = img.height * ratio;
			const dx = (canvas.width - dw) / 2;
			const dy = (canvas.height - dh) / 2;
			ctx.fillStyle = "#0f1814";
			ctx.fillRect(0, 0, canvas.width, canvas.height);
			ctx.drawImage(img, dx, dy, dw, dh);
		};
		img.src = src;
	}, [
		activeTab,
		order?.id,
		order?.modelPhoto,
		order?.photo
	]);
	import_react.useEffect(() => {
		return () => {
			if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") mediaRecorderRef.current.stop();
		};
	}, []);
	if (!order) return null;
	const trackingCode = draft.trackingCode || generateTrackingCode(order.id);
	const currentStage = draft.stage || resolveOrderStage(meta, order.livre);
	const stagePct = getStageProgressPercent(currentStage);
	const netTotal = computeNetOrderTotal(order.prix, draft);
	const balance = Math.max(0, netTotal - order.paye);
	const barcode = encodeCode39Bars(trackingCode);
	const clientKey = `${order.nom}|${order.tel}`.trim().toLowerCase();
	const measurementHistory = readMeasurementHistory()[clientKey] || [];
	const handleSave = (nextOverride) => {
		const payload = {
			...nextOverride ?? draft,
			trackingCode,
			updatedAt: (/* @__PURE__ */ new Date()).toISOString()
		};
		if (!onSaveMeta(order.id, payload)) {
			setSavedToast(false);
			setSaveError(ta(lang, "storageFullError"));
			return;
		}
		setSaveError("");
		playUiSound("success");
		setSavedToast(true);
		window.setTimeout(() => setSavedToast(false), 1800);
		if (payload.stage === "livre" && !order.livre) onToggleDelivered(order, true);
		else if (payload.stage && payload.stage !== "livre" && order.livre) onToggleDelivered(order, false);
	};
	const handleSelectStage = (stage) => {
		playUiSound(stage === "livre" || stage === "pret" ? "success" : "pop");
		const next = {
			...draft,
			stage
		};
		setDraft(next);
		handleSave(next);
	};
	const startRecording = async () => {
		setRecordError("");
		if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
			setRecordError(ts(lang, "micUnavailableErr"));
			return;
		}
		try {
			const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
			const recorder = new MediaRecorder(stream);
			audioChunksRef.current = [];
			recorder.ondataavailable = (ev) => {
				if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
			};
			recorder.onstop = () => {
				stream.getTracks().forEach((t) => t.stop());
				const blob = new Blob(audioChunksRef.current, { type: recorder.mimeType || "audio/webm" });
				if (blob.size > 45e4) {
					setRecordError(ts(lang, "voiceTooLongErr"));
					return;
				}
				const reader = new FileReader();
				reader.onload = () => {
					const dataUrl = typeof reader.result === "string" ? reader.result : "";
					if (isSafeAudioDataUrl(dataUrl)) {
						const next = {
							...draft,
							voiceNote: dataUrl
						};
						if (!onSaveMeta(order.id, {
							...next,
							trackingCode,
							updatedAt: (/* @__PURE__ */ new Date()).toISOString()
						})) {
							setRecordError(ta(lang, "storageFullError"));
							return;
						}
						setDraft(next);
						playUiSound("success");
					} else setRecordError(ts(lang, "audioUnsupportedErr"));
				};
				reader.readAsDataURL(blob);
			};
			recorder.start();
			mediaRecorderRef.current = recorder;
			setRecording(true);
			playUiSound("capture");
		} catch {
			setRecordError(ts(lang, "micDeniedErr"));
		}
	};
	const stopRecording = () => {
		if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") mediaRecorderRef.current.stop();
		setRecording(false);
	};
	const getCanvasPoint = (e) => {
		const canvas = canvasRef.current;
		if (!canvas) return {
			x: 0,
			y: 0
		};
		const rect = canvas.getBoundingClientRect();
		return {
			x: (e.clientX - rect.left) / rect.width * canvas.width,
			y: (e.clientY - rect.top) / rect.height * canvas.height
		};
	};
	const onCanvasDown = (e) => {
		drawingRef.current = true;
		lastPointRef.current = getCanvasPoint(e);
		e.currentTarget.setPointerCapture(e.pointerId);
	};
	const onCanvasMove = (e) => {
		if (!drawingRef.current || !lastPointRef.current) return;
		const canvas = canvasRef.current;
		const ctx = canvas?.getContext("2d");
		if (!canvas || !ctx) return;
		const nextPt = getCanvasPoint(e);
		ctx.strokeStyle = penColor;
		ctx.lineWidth = 3.5;
		ctx.lineCap = "round";
		ctx.lineJoin = "round";
		ctx.beginPath();
		ctx.moveTo(lastPointRef.current.x, lastPointRef.current.y);
		ctx.lineTo(nextPt.x, nextPt.y);
		ctx.stroke();
		lastPointRef.current = nextPt;
		setHasSketch(true);
	};
	const onCanvasUp = () => {
		drawingRef.current = false;
		lastPointRef.current = null;
	};
	const handleSaveSketch = () => {
		const canvas = canvasRef.current;
		if (!canvas) return;
		try {
			const dataUrl = canvas.toDataURL("image/jpeg", .72);
			const next = {
				...draft,
				annotatedPhoto: dataUrl
			};
			setDraft(next);
			handleSave(next);
			setHasSketch(false);
		} catch {}
	};
	const handleClearSketch = () => {
		const next = {
			...draft,
			annotatedPhoto: void 0
		};
		setDraft(next);
		setHasSketch(false);
		const canvas = canvasRef.current;
		const ctx = canvas?.getContext("2d");
		if (canvas && ctx) {
			ctx.fillStyle = "#0f1814";
			ctx.fillRect(0, 0, canvas.width, canvas.height);
		}
		onSaveMeta(order.id, {
			...next,
			trackingCode,
			updatedAt: (/* @__PURE__ */ new Date()).toISOString()
		});
		playUiSound("delete");
	};
	const handleAddAlteration = (e) => {
		e.preventDefault();
		if (!altNote.trim()) return;
		const entry = {
			id: `sav-${Date.now()}`,
			date: todayISO,
			note: altNote.trim(),
			cost: Math.max(0, Math.round(Number(altCost) || 0)),
			status: "ouverte"
		};
		const next = {
			...draft,
			alterations: [entry, ...draft.alterations ?? []]
		};
		setDraft(next);
		setAltNote("");
		setAltCost("");
		handleSave(next);
	};
	const handleCycleAltStatus = (id) => {
		const nextAlts = (draft.alterations ?? []).map((a) => {
			if (a.id !== id) return a;
			const nextStatus = a.status === "ouverte" ? "prete" : a.status === "prete" ? "terminee" : "ouverte";
			return {
				...a,
				status: nextStatus
			};
		});
		const next = {
			...draft,
			alterations: nextAlts
		};
		setDraft(next);
		handleSave(next);
	};
	const handleDeleteAlt = (id) => {
		const next = {
			...draft,
			alterations: (draft.alterations ?? []).filter((a) => a.id !== id)
		};
		setDraft(next);
		handleSave(next);
	};
	const phoneDigits = normalizeWhatsAppPhone(order.tel);
	const trackingMsg = [
		`*${brandTitle}* — ${trackingCode}`,
		`${order.nom} · ${order.habit}`,
		`${ta(lang, "modalTabWorkflow")}: ${ta(lang, `stage_${currentStage}`)} (${stagePct}%)`,
		draft.fittingDate ? `${ta(lang, "fittingDate")}: ${formatDateDisplay(draft.fittingDate)}` : "",
		`${formatMoney(balance)} ${balance > 0 ? `— ${ta(lang, "remainingShort")}` : `— ${ta(lang, "paidLabel")}`}`,
		order.date ? `${ta(lang, "deliveryLabel")}: ${formatDateDisplay(order.date)}` : ""
	].filter(Boolean).join("\n");
	const waHref = phoneDigits ? `https://wa.me/${phoneDigits}?text=${encodeURIComponent(trackingMsg)}` : `https://wa.me/?text=${encodeURIComponent(trackingMsg)}`;
	return /* @__PURE__ */ import_jsx_runtime.jsx("div", {
		role: "dialog",
		"aria-modal": "true",
		"aria-label": `${ta(lang, "navAtelier")} — ${order.habit}`,
		onClick: (e) => {
			if (e.target === e.currentTarget) onClose();
		},
		className: "fixed inset-0 z-50 bg-[#061710]/65 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4",
		children: /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
			className: "w-full max-w-2xl max-h-[92dvh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#131916] border border-[#dfe5e0] dark:border-[#232d28] shadow-2xl overflow-hidden",
			children: [
				/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "px-5 py-4 bg-gradient-to-r from-[#0a3f30] to-[#0d523e] text-white flex items-center justify-between gap-3 shrink-0",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "min-w-0",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("h2", {
							className: "font-display text-lg font-bold truncate flex items-center gap-2",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(Scissors, { className: "w-4 h-4 text-[#f0c954] shrink-0 fx-ico-snip" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
								className: "truncate",
								children: order.habit
							})]
						}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
							className: "text-xs text-[#cde2d7] truncate font-mono-num",
							children: [
								order.nom,
								" · ",
								trackingCode,
								" · ",
								ta(lang, `stage_${currentStage}`)
							]
						})]
					}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
						type: "button",
						onClick: onClose,
						"aria-label": ta(lang, "closeLabel"),
						className: "w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center shrink-0 cursor-pointer",
						children: /* @__PURE__ */ import_jsx_runtime.jsx(X, { className: "w-4 h-4" })
					})]
				}),
				/* @__PURE__ */ import_jsx_runtime.jsx("div", {
					className: "px-4 py-2.5 bg-[#f4f6f4] dark:bg-[#0d1310] border-b border-[#dfe5e0] dark:border-[#232d28] flex items-center gap-1.5 overflow-x-auto shrink-0",
					children: [
						{
							id: "workflow",
							label: ta(lang, "modalTabWorkflow")
						},
						{
							id: "craft",
							label: ta(lang, "modalTabCraft")
						},
						{
							id: "sav",
							label: ta(lang, "modalTabSav")
						}
					].map((tItem) => /* @__PURE__ */ import_jsx_runtime.jsx("button", {
						type: "button",
						"data-sound": "pop",
						onClick: () => setActiveTab(tItem.id),
						className: `min-h-[36px] px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${activeTab === tItem.id ? "bg-[#0f5c46] text-white dark:bg-[#d8b268] dark:text-[#0b0f0d]" : "text-[#4e5953] dark:text-[#a9b5ae] hover:bg-white dark:hover:bg-[#19211d]"}`,
						children: tItem.label
					}, tItem.id))
				}),
				/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "flex-1 overflow-y-auto p-4 sm:p-5 space-y-4",
					children: [
						activeTab === "workflow" && /* @__PURE__ */ import_jsx_runtime.jsxs(import_jsx_runtime.Fragment, { children: [
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "space-y-2",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "flex items-center justify-between text-xs font-semibold text-[#4e5953] dark:text-[#a9b5ae]",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: ta(lang, "modalTabWorkflow") }), /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
											className: "font-mono-num text-[#0f5c46] dark:text-[#d8b268]",
											children: [stagePct, "%"]
										})]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("div", {
										className: "h-1.5 rounded-full bg-[#e6ece7] dark:bg-[#1e2722] overflow-hidden",
										children: /* @__PURE__ */ import_jsx_runtime.jsx("div", {
											className: "h-full rounded-full bg-gradient-to-r from-[#0f5c46] to-[#d8b268] transition-all duration-300",
											style: { width: `${stagePct}%` }
										})
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("div", {
										className: "grid grid-cols-2 sm:grid-cols-4 gap-1.5 pt-1",
										children: WORKFLOW_STAGES.map((st, idx) => {
											const active = currentStage === st;
											const done = WORKFLOW_STAGES.indexOf(currentStage) > idx;
											return /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
												type: "button",
												"data-sound": st === "livre" ? "success" : "pop",
												onClick: () => handleSelectStage(st),
												className: `min-h-[38px] px-2.5 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 text-start cursor-pointer transition-all ${active ? "bg-[#0f5c46] border-[#0f5c46] text-white dark:bg-[#d8b268] dark:border-[#d8b268] dark:text-[#0b0f0d] shadow-xs" : done ? "bg-[#ebf4f0] border-[#b9decb] text-[#0f5c46] dark:bg-[#10241c] dark:border-[#1f4f3c] dark:text-[#36c18b]" : "bg-white border-[#dfe5e0] text-[#4e5953] dark:bg-[#161e1a] dark:border-[#26322c] dark:text-[#a9b5ae]"}`,
												children: [/* @__PURE__ */ import_jsx_runtime.jsx(Check, { className: `w-3.5 h-3.5 shrink-0 ${active || done ? "opacity-100" : "opacity-20"}` }), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
													className: "truncate",
													children: ta(lang, `stage_${st}`)
												})]
											}, st);
										})
									})
								]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "grid grid-cols-1 sm:grid-cols-2 gap-3",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
										className: "space-y-1 text-xs font-semibold text-[#3b4741] dark:text-[#c7d2cb]",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: ta(lang, "priorityLabel") }), /* @__PURE__ */ import_jsx_runtime.jsxs("select", {
											value: draft.priority || "normal",
											onChange: (e) => setDraft({
												...draft,
												priority: e.target.value
											}),
											className: "w-full min-h-[42px] px-3 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f7f9f7] dark:bg-[#0d1310] text-sm text-[#101613] dark:text-[#f1f4f2]",
											children: [
												/* @__PURE__ */ import_jsx_runtime.jsx("option", {
													value: "normal",
													children: ta(lang, "prio_normal")
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("option", {
													value: "haute",
													children: ta(lang, "prio_haute")
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("option", {
													value: "urgente",
													children: ta(lang, "prio_urgente")
												})
											]
										})]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
										className: "space-y-1 text-xs font-semibold text-[#3b4741] dark:text-[#c7d2cb]",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: ta(lang, "fittingDate") }), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
											type: "date",
											value: draft.fittingDate || "",
											onChange: (e) => setDraft({
												...draft,
												fittingDate: e.target.value
											}),
											className: "w-full min-h-[42px] px-3 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f7f9f7] dark:bg-[#0d1310] text-sm text-[#101613] dark:text-[#f1f4f2]"
										})]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
										className: "space-y-1 text-xs font-semibold text-[#3b4741] dark:text-[#c7d2cb]",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: ta(lang, "assignedTo") }), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
											type: "text",
											placeholder: ta(lang, "workersPlaceholder"),
											value: draft.assignedTo || "",
											onChange: (e) => setDraft({
												...draft,
												assignedTo: e.target.value
											}),
											className: "w-full min-h-[42px] px-3 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f7f9f7] dark:bg-[#0d1310] text-sm text-[#101613] dark:text-[#f1f4f2]"
										})]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
										className: "space-y-1 text-xs font-semibold text-[#3b4741] dark:text-[#c7d2cb]",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: ta(lang, "workerPayLabel") }), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
											type: "number",
											min: "0",
											step: "any",
											value: draft.workerPay ?? "",
											onChange: (e) => setDraft({
												...draft,
												workerPay: Number(e.target.value) || 0
											}),
											className: "w-full min-h-[42px] px-3 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f7f9f7] dark:bg-[#0d1310] text-sm font-mono-num text-[#101613] dark:text-[#f1f4f2]"
										})]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
										className: "space-y-1 text-xs font-semibold text-[#3b4741] dark:text-[#c7d2cb]",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: ta(lang, "discountLabel") }), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
											type: "number",
											min: "0",
											step: "any",
											value: draft.discount ?? "",
											onChange: (e) => setDraft({
												...draft,
												discount: Number(e.target.value) || 0
											}),
											className: "w-full min-h-[42px] px-3 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f7f9f7] dark:bg-[#0d1310] text-sm font-mono-num text-[#101613] dark:text-[#f1f4f2]"
										})]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
										className: "space-y-1 text-xs font-semibold text-[#3b4741] dark:text-[#c7d2cb]",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: ta(lang, "paymentChannel") }), /* @__PURE__ */ import_jsx_runtime.jsxs("select", {
											value: draft.paymentChannel || "especes",
											onChange: (e) => setDraft({
												...draft,
												paymentChannel: e.target.value
											}),
											className: "w-full min-h-[42px] px-3 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f7f9f7] dark:bg-[#0d1310] text-sm text-[#101613] dark:text-[#f1f4f2]",
											children: [
												/* @__PURE__ */ import_jsx_runtime.jsx("option", {
													value: "especes",
													children: ta(lang, "pay_especes")
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("option", {
													value: "mtn_momo",
													children: ta(lang, "pay_mtn_momo")
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("option", {
													value: "orange_money",
													children: ta(lang, "pay_orange_money")
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("option", {
													value: "virement",
													children: ta(lang, "pay_virement")
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("option", {
													value: "carte",
													children: ta(lang, "pay_carte")
												})
											]
										})]
									})
								]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
								className: "flex items-center gap-2.5 text-sm font-medium text-[#101613] dark:text-[#e9eeeb] cursor-pointer",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("input", {
									type: "checkbox",
									checked: Boolean(draft.isQuote),
									onChange: (e) => setDraft({
										...draft,
										isQuote: e.target.checked
									}),
									className: "w-4 h-4 accent-[#0f5c46]"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: ta(lang, "isQuoteLabel") })]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("a", {
								href: waHref,
								target: "_blank",
								rel: "noopener noreferrer",
								className: "group fx-btn w-full min-h-[44px] px-4 rounded-xl border border-[#b9decb] dark:border-[#1f4f3c] bg-[#ebf4f0] dark:bg-[#10241c] text-sm font-semibold text-[#0f5c46] dark:text-[#36c18b] flex items-center justify-center gap-2 hover:bg-[#dceee5] transition-colors",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx(MessageCircle, { className: "w-4 h-4 fx-ico-chat" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: ta(lang, "shareTracking") })]
							})
						] }),
						activeTab === "craft" && /* @__PURE__ */ import_jsx_runtime.jsxs(import_jsx_runtime.Fragment, { children: [
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "grid grid-cols-1 sm:grid-cols-2 gap-3",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
										className: "space-y-1 text-xs font-semibold text-[#3b4741] dark:text-[#c7d2cb]",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: ta(lang, "fabricTypeLabel") }), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
											type: "text",
											value: draft.fabricType || "",
											onChange: (e) => setDraft({
												...draft,
												fabricType: e.target.value
											}),
											placeholder: ta(lang, "fabricPlaceholder"),
											className: "w-full min-h-[42px] px-3 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f7f9f7] dark:bg-[#0d1310] text-sm text-[#101613] dark:text-[#f1f4f2]"
										})]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
										className: "space-y-1 text-xs font-semibold text-[#3b4741] dark:text-[#c7d2cb]",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: ta(lang, "fabricColorLabel") }), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
											type: "text",
											value: draft.fabricColor || "",
											onChange: (e) => setDraft({
												...draft,
												fabricColor: e.target.value
											}),
											placeholder: ta(lang, "colorPlaceholder"),
											className: "w-full min-h-[42px] px-3 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f7f9f7] dark:bg-[#0d1310] text-sm text-[#101613] dark:text-[#f1f4f2]"
										})]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
										className: "space-y-1 text-xs font-semibold text-[#3b4741] dark:text-[#c7d2cb]",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: ta(lang, "fabricLengthLabel") }), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
											type: "text",
											value: draft.fabricLength || "",
											onChange: (e) => setDraft({
												...draft,
												fabricLength: e.target.value
											}),
											placeholder: ta(lang, "lengthPlaceholder"),
											className: "w-full min-h-[42px] px-3 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f7f9f7] dark:bg-[#0d1310] text-sm text-[#101613] dark:text-[#f1f4f2]"
										})]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("label", {
										className: "space-y-1 text-xs font-semibold text-[#3b4741] dark:text-[#c7d2cb]",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: ta(lang, "suppliesByLabel") }), /* @__PURE__ */ import_jsx_runtime.jsxs("select", {
											value: draft.suppliesBy || "client",
											onChange: (e) => setDraft({
												...draft,
												suppliesBy: e.target.value
											}),
											className: "w-full min-h-[42px] px-3 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f7f9f7] dark:bg-[#0d1310] text-sm text-[#101613] dark:text-[#f1f4f2]",
											children: [
												/* @__PURE__ */ import_jsx_runtime.jsx("option", {
													value: "client",
													children: ta(lang, "sup_client")
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("option", {
													value: "atelier",
													children: ta(lang, "sup_atelier")
												}),
												/* @__PURE__ */ import_jsx_runtime.jsx("option", {
													value: "partage",
													children: ta(lang, "sup_partage")
												})
											]
										})]
									})
								]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "rounded-2xl border border-[#dfe5e0] dark:border-[#232d28] bg-[#f7f9f7] dark:bg-[#0d1310] p-3.5 space-y-2.5",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "flex items-center justify-between gap-2",
										children: [/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
											className: "text-xs font-bold text-[#101613] dark:text-[#f1f4f2] flex items-center gap-1.5",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx(Mic, { className: "w-4 h-4 text-[#0f5c46] dark:text-[#d8b268]" }), ta(lang, "voiceNoteTitle")]
										}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "flex items-center gap-2",
											children: [recording ? /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
												type: "button",
												"data-sound": "toggle",
												onClick: stopRecording,
												className: "min-h-[34px] px-3 rounded-lg bg-[#b92b27] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer",
												children: [/* @__PURE__ */ import_jsx_runtime.jsx(Square, { className: "w-3 h-3 fill-current" }), ta(lang, "recordStop")]
											}) : /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
												type: "button",
												"data-sound": "capture",
												"aria-label": `${ta(lang, "voiceNoteTitle")} — ${ta(lang, "recordStart")}`,
												onClick: () => void startRecording(),
												className: "min-h-[34px] px-3 rounded-lg bg-[#0f5c46] dark:bg-[#d8b268] text-white dark:text-[#0b0f0d] text-xs font-semibold flex items-center gap-1.5 cursor-pointer",
												children: [/* @__PURE__ */ import_jsx_runtime.jsx(Mic, { className: "w-3.5 h-3.5" }), ta(lang, "recordStart")]
											}), draft.voiceNote && /* @__PURE__ */ import_jsx_runtime.jsx("button", {
												type: "button",
												"data-sound": "delete",
												onClick: () => {
													const next = {
														...draft,
														voiceNote: void 0
													};
													setDraft(next);
													onSaveMeta(order.id, {
														...next,
														trackingCode,
														updatedAt: (/* @__PURE__ */ new Date()).toISOString()
													});
												},
												"aria-label": ta(lang, "deleteMemoLabel"),
												className: "min-h-[34px] w-8 rounded-lg border border-[#f2c4c2] text-[#b92b27] flex items-center justify-center cursor-pointer",
												children: /* @__PURE__ */ import_jsx_runtime.jsx(Trash2, { className: "w-3.5 h-3.5" })
											})]
										})]
									}),
									recordError && /* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "text-xs text-[#b92b27]",
										children: recordError
									}),
									isSafeAudioDataUrl(draft.voiceNote) && /* @__PURE__ */ import_jsx_runtime.jsx("audio", {
										controls: true,
										src: draft.voiceNote,
										className: "w-full h-9"
									})
								]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "rounded-2xl border border-[#dfe5e0] dark:border-[#232d28] bg-[#f7f9f7] dark:bg-[#0d1310] p-3.5 space-y-2.5",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex flex-wrap items-center justify-between gap-2",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
										className: "text-xs font-bold text-[#101613] dark:text-[#f1f4f2] flex items-center gap-1.5",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx(PenLine, { className: "w-4 h-4 text-[#0f5c46] dark:text-[#d8b268]" }), ta(lang, "sketchTitle")]
									}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "flex items-center gap-1.5",
										children: [
											PEN_COLORS.map((c) => /* @__PURE__ */ import_jsx_runtime.jsx("button", {
												type: "button",
												"aria-label": c,
												onClick: () => setPenColor(c),
												style: { backgroundColor: c },
												className: `w-5 h-5 rounded-full border-2 cursor-pointer ${penColor === c ? "border-[#0f5c46] scale-110" : "border-black/20"}`
											}, c)),
											/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
												type: "button",
												"data-sound": "delete",
												onClick: handleClearSketch,
												className: "ms-1 px-2 py-1 rounded-lg border border-[#dfe5e0] dark:border-[#2a3630] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer",
												children: [/* @__PURE__ */ import_jsx_runtime.jsx(Eraser, { className: "w-3 h-3" }), ta(lang, "clearSketch")]
											}),
											hasSketch && /* @__PURE__ */ import_jsx_runtime.jsx("button", {
												type: "button",
												"data-sound": "success",
												onClick: handleSaveSketch,
												className: "px-2.5 py-1 rounded-lg bg-[#0f5c46] text-white text-[11px] font-semibold cursor-pointer",
												children: ta(lang, "saveBtn")
											})
										]
									})]
								}), /* @__PURE__ */ import_jsx_runtime.jsx("canvas", {
									ref: canvasRef,
									width: 560,
									height: 260,
									onPointerDown: onCanvasDown,
									onPointerMove: onCanvasMove,
									onPointerUp: onCanvasUp,
									onPointerLeave: onCanvasUp,
									className: "w-full h-auto rounded-xl border border-[#cfd8d2] dark:border-[#2a3630] touch-none cursor-crosshair bg-[#0f1814]"
								})]
							}),
							measurementHistory.length > 0 && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "space-y-2",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("h3", {
									className: "text-xs font-bold text-[#4e5953] dark:text-[#a9b5ae]",
									children: [
										ta(lang, "historyCompare"),
										" (",
										measurementHistory.length,
										")"
									]
								}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
									className: "space-y-1.5 max-h-36 overflow-y-auto",
									children: measurementHistory.map((snap, i) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "rounded-xl border border-[#dfe5e0] dark:border-[#232d28] px-3 py-2 text-xs flex flex-wrap items-center gap-x-2 gap-y-1",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
											className: "font-mono-num font-bold text-[#0f5c46] dark:text-[#d8b268]",
											children: formatDateDisplay(snap.date)
										}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
											className: "text-[#4e5953] dark:text-[#a9b5ae]",
											children: Object.entries(snap.values).slice(0, 6).map(([k, v]) => `${k}: ${v}`).join(" · ")
										})]
									}, `${snap.date}-${i}`))
								})]
							})
						] }),
						activeTab === "sav" && /* @__PURE__ */ import_jsx_runtime.jsxs(import_jsx_runtime.Fragment, { children: [
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								id: "printable-receipt",
								className: "rounded-2xl border-2 border-dashed border-[#0f5c46]/40 dark:border-[#d8b268]/40 bg-[#fafbf9] dark:bg-[#0d1310] p-4 space-y-2.5 text-center",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "flex items-center justify-between text-xs font-bold text-[#0f5c46] dark:text-[#d8b268]",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: brandTitle }), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
											className: "font-mono-num",
											children: trackingCode
										})]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
										className: "font-display text-lg font-bold text-[#101613] dark:text-[#f1f4f2]",
										children: [
											order.nom,
											" · ",
											order.habit
										]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
										className: "text-xs text-[#4e5953] dark:text-[#a9b5ae]",
										children: [
											draft.fabricType ? `${draft.fabricType}${draft.fabricLength ? ` (${draft.fabricLength})` : ""} · ` : "",
											draft.assignedTo ? `${draft.assignedTo} · ` : "",
											order.date ? formatDateDisplay(order.date) : "",
											balance > 0 ? ` · ${formatMoney(balance)}` : ` · ${ta(lang, "paidLabel")}`
										]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("div", {
										className: "flex justify-center pt-1",
										children: /* @__PURE__ */ import_jsx_runtime.jsx("svg", {
											viewBox: `0 0 ${barcode.width} 48`,
											className: "h-12 w-full max-w-[260px] bg-white rounded-md px-2 py-1",
											role: "img",
											"aria-label": `Barcode ${trackingCode}`,
											children: barcode.bars.map((b, i) => /* @__PURE__ */ import_jsx_runtime.jsx("rect", {
												x: b.x,
												y: 4,
												width: b.w,
												height: 40,
												fill: "#101613"
											}, i))
										})
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
										type: "button",
										"data-sound": "tap",
										onClick: () => window.print(),
										className: "no-print mt-1 inline-flex items-center gap-1.5 min-h-[38px] px-4 rounded-xl bg-[#0f5c46] dark:bg-[#d8b268] text-white dark:text-[#0b0f0d] text-xs font-semibold cursor-pointer",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx(Printer, { className: "w-3.5 h-3.5" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: ta(lang, "printTag") })]
									})
								]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("form", {
								onSubmit: handleAddAlteration,
								className: "space-y-2",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
									className: "text-xs font-bold text-[#3b4741] dark:text-[#c7d2cb] flex items-center gap-1.5",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(Wrench, { className: "w-3.5 h-3.5 text-[#a87e34]" }), ta(lang, "addAlteration")]
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex flex-col sm:flex-row gap-2",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsx("input", {
											type: "text",
											value: altNote,
											onChange: (e) => setAltNote(e.target.value),
											placeholder: ta(lang, "altPlaceholder"),
											className: "flex-1 min-h-[42px] px-3 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f7f9f7] dark:bg-[#0d1310] text-sm"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("input", {
											type: "number",
											min: "0",
											value: altCost,
											onChange: (e) => setAltCost(e.target.value),
											placeholder: ta(lang, "altCostPlaceholder"),
											className: "w-full sm:w-28 min-h-[42px] px-3 rounded-xl border border-[#dfe5e0] dark:border-[#2a3630] bg-[#f7f9f7] dark:bg-[#0d1310] text-sm font-mono-num"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
											type: "submit",
											"data-sound": "success",
											className: "min-h-[42px] px-4 rounded-xl bg-[#0f5c46] dark:bg-[#d8b268] text-white dark:text-[#0b0f0d] text-xs font-semibold flex items-center justify-center gap-1 shrink-0 cursor-pointer",
											children: [/* @__PURE__ */ import_jsx_runtime.jsx(Plus, { className: "w-4 h-4" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: "OK" })]
										})
									]
								})]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("div", {
								className: "space-y-1.5",
								children: (draft.alterations ?? []).length === 0 ? /* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-xs text-[#6c7770] text-center py-4",
									children: ta(lang, "noDataYet")
								}) : (draft.alterations ?? []).map((alt) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "rounded-xl border border-[#dfe5e0] dark:border-[#232d28] px-3.5 py-2.5 flex items-center justify-between gap-2",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "min-w-0",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "text-sm font-medium text-[#101613] dark:text-[#f1f4f2] truncate",
											children: alt.note
										}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
											className: "text-[11px] font-mono-num text-[#6c7770]",
											children: [
												formatDateDisplay(alt.date),
												" · ",
												formatMoney(alt.cost)
											]
										})]
									}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "flex items-center gap-1.5 shrink-0",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("button", {
											type: "button",
											"data-sound": "pop",
											onClick: () => handleCycleAltStatus(alt.id),
											className: `px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${alt.status === "terminee" ? "bg-[#ebf4f0] text-[#0f5c46] dark:bg-[#10241c] dark:text-[#36c18b]" : alt.status === "prete" ? "bg-[#f7f1e3] text-[#8c641c] dark:bg-[#262116] dark:text-[#d8b268]" : "bg-[#fdf2f2] text-[#b92b27] dark:bg-[#2d1616] dark:text-[#f27c75]"}`,
											children: ta(lang, `altStatus_${alt.status}`)
										}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
											type: "button",
											"data-sound": "delete",
											onClick: () => handleDeleteAlt(alt.id),
											"aria-label": ta(lang, "deleteLabel"),
											className: "p-1.5 rounded-lg text-[#8c9891] hover:text-[#b92b27] cursor-pointer",
											children: /* @__PURE__ */ import_jsx_runtime.jsx(Trash2, { className: "w-3.5 h-3.5" })
										})]
									})]
								}, alt.id))
							})
						] })
					]
				}),
				/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "px-5 py-3.5 bg-[#f4f6f4] dark:bg-[#0d1310] border-t border-[#dfe5e0] dark:border-[#232d28] flex items-center justify-between gap-3 shrink-0",
					children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
						className: `text-xs font-semibold truncate ${saveError ? "text-[#b92b27] dark:text-[#f27c75]" : "text-[#0f5c46] dark:text-[#36c18b]"}`,
						children: saveError ? saveError : savedToast ? ta(lang, "savedMsg") : `${formatMoney(netTotal)} · ${formatMoney(balance)}`
					}), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
						type: "button",
						"data-sound": "success",
						onClick: () => handleSave(),
						className: "fx-sheen fx-btn min-h-[42px] px-5 rounded-xl bg-[#0f5c46] hover:bg-[#0b4a38] dark:bg-[#d8b268] text-white dark:text-[#0b0f0d] text-sm font-bold inline-flex items-center gap-2 cursor-pointer",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx(Save, { className: "w-4 h-4 relative z-10" }), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
							className: "relative z-10",
							children: ta(lang, "saveBtn")
						})]
					})]
				})
			]
		})
	});
}
export { AtelierProModal };
