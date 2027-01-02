import React, { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "motion/react";
import { X, Send, BookOpen, FilePlus, Loader2, Minimize2, Maximize2, Edit2, Paperclip, FileText, Check, History, Plus, MessageSquare, Trash2, ArrowLeft, ExternalLink, Menu, Orbit, Sparkles, Compass, Copy, RefreshCw, Volume2, VolumeX, Mic, MicOff, Square, Pin, Download, Search, BookMarked } from "lucide-react";
import { ErrorBoundary } from "./ErrorBoundary";
import { TarotLogo, TarotAISeal } from "./TarotLogo";
import { renderTarotContent, extractCleanChatMessage } from "../utils/tarotFormatter";
import { useCategories } from "../context/CategoryContext";

interface SuggestedAction {
  type: "create_article" | "view_article" | "view_dm" | "view_graph";
  title: string;
  payload?: {
    title?: string;
    category?: string;
    content?: string;
    summary?: string;
    slug?: string;
    path?: string;
    graphType?: "cosmos" | "magias" | "hub";
    star?: string;
    pillar?: string;
  };
}

interface ExecutionResult {
  success: boolean;
  action: string;
  details: string;
  modifiedSlugs?: string[];
}

interface PendingEdit {
  isNew: boolean;
  isDelete?: boolean;
  isBatch?: boolean;
  action?: string;
  instructions?: string;
  targetSlugs?: string[];
  slug?: string;
  title?: string;
  category?: string;
  summary?: string;
  content?: string;
  changeInstructions?: string;
}

interface WikiSource {
  title: string;
  slug: string;
  category?: string;
  summary?: string;
  reason?: string;
}

interface AgentProcessStep {
  id: string;
  title: string;
  tool: string;
  status: "done" | "warning";
  durationMs: number;
  summary: string;
  metrics?: string;
}

interface ChatBestiaryCard {
  index: string;
  name: string;
  name_es: string;
  type_es: string;
  size_es: string;
  cr: number;
  ac: number;
  hp: number;
  source?: string;
  source_name?: string;
  image_url?: string;
  fallback_image_url?: string;
  environment_es?: string[];
  summary?: string;
}

interface ChatMapCard {
  id: string;
  name: string;
  description?: string;
  cover_image?: string;
  folder_name?: string;
  pins_count?: number;
  url: string;
}

interface ChatMessage {
  role: "user" | "model";
  text: string;
  suggestedAction?: SuggestedAction | null;
  executionResult?: ExecutionResult | null;
  attachedFileName?: string;
  sources?: WikiSource[];
  bestiaryCards?: ChatBestiaryCard[];
  mapCards?: ChatMapCard[];
  responseMode?: string;
  agentSteps?: AgentProcessStep[];
  engineUsed?: "llm_wiki_agent" | "local_wiki_agent";
  followUps?: string[];
}

interface ChatThread {
  id: string;
  title: string;
  createdAt: number;
  pinned?: boolean;
  history: ChatMessage[];
}

type TarotResponseMode = "preciso" | "profundo" | "resumen" | "comparar";

const RESPONSE_MODES: { id: TarotResponseMode; label: string; desc: string }[] = [
  { id: "preciso", label: "Preciso", desc: "Respuesta directa y exacta" },
  { id: "profundo", label: "Profundo", desc: "Investigación exhaustiva en la wiki" },
  { id: "resumen", label: "Resumen", desc: "Síntesis rápida en puntos clave" },
  { id: "comparar", label: "Comparar", desc: "Análisis paralelo entre entidades" },
];

function TarotChatbotInner({ standalone = false }: { standalone?: boolean }) {
  const [internalIsOpen, setInternalIsOpen] = useState(standalone ? true : false);
  const isOpen = standalone || internalIsOpen;
  const setIsOpen = (val: boolean) => {
    if (!standalone) {
      setInternalIsOpen(val);
    }
  };
  const { mergedCategories } = useCategories();
  const [message, setMessage] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  // Threads / sessions managed in browser local cache
  const [threads, setThreads] = useState<ChatThread[]>(() => {
    try {
      const cached = localStorage.getItem("tarot_chats_history");
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const sanitized = parsed.map((t: any, i: number) => ({
            id: t?.id || `thread-${i}-${Date.now()}`,
            title: t?.title || `Consulta #${i + 1}`,
            createdAt: typeof t?.createdAt === "number" ? t.createdAt : Date.now(),
            history: Array.isArray(t?.history)
              ? t.history
                  .map((m: any) => ({
                    ...m,
                    text: m?.text || m?.message || m?.response || ""
                  }))
                  .filter(
                    (m: any) =>
                      m &&
                      typeof m.text === "string" &&
                      m.text.trim() &&
                      !m.text.includes("Invalid API Key") &&
                      !m.text.includes("invalid_api_key")
                  )
              : []
          })).filter(t => t.history.length > 0);

          if (sanitized.length > 0) return sanitized;
        }
      }
    } catch (e) {
      console.error("Error reading cached threads:", e);
    }
    return [{
      id: "default-thread",
      title: "Consulta Inicial",
      createdAt: Date.now(),
      history: [
        {
          role: "model",
          text: "<p>Mi nombre es Tarot, gran bibliotecario de la Gran Biblioteca de Kaliria. Pues tengo todas las respuestas, pero también todas las preguntas. Por ello todo el que desea conocer ha de saber primero.</p><p>Pues bien ¿Qué deseas conocer?</p>"
        }
      ]
    }];
  });

  const [activeThreadId, setActiveThreadId] = useState<string>(() => {
    try {
      const cachedActiveId = localStorage.getItem("tarot_active_thread_id");
      return cachedActiveId || "default-thread";
    } catch {
      return "default-thread";
    }
  });

  const [isThreadsOpen, setIsThreadsOpen] = useState(false);
  const [inlineGraphTarget, setInlineGraphTarget] = useState<{
    isOpen: boolean;
    graphType: "cosmos" | "magias" | "hub";
    star?: string;
    pillar?: string;
  } | null>(null);

  // Sync threads to localStorage safely
  useEffect(() => {
    try {
      localStorage.setItem("tarot_chats_history", JSON.stringify(threads));
    } catch (e) {
      console.warn("Could not save tarot_chats_history:", e);
    }
  }, [threads]);

  useEffect(() => {
    try {
      localStorage.setItem("tarot_active_thread_id", activeThreadId);
    } catch (e) {
      console.warn("Could not save tarot_active_thread_id:", e);
    }
  }, [activeThreadId]);

  // Derived state: current active thread and its history
  const activeThread = (threads && threads.find(t => t && t.id === activeThreadId)) || threads?.[0] || { 
    id: "default-thread",
    title: "Consulta Inicial",
    createdAt: Date.now(),
    history: [] 
  };
  const history = Array.isArray(activeThread?.history) ? activeThread.history : [];

  // Custom setter for active thread history
  const setHistory = (newHistoryOrFunc: ChatMessage[] | ((prev: ChatMessage[]) => ChatMessage[])) => {
    setThreads(prevThreads => {
      const list = Array.isArray(prevThreads) ? prevThreads : [];
      return list.map(t => {
        if (t && t.id === activeThreadId) {
          const currentH = Array.isArray(t.history) ? t.history : [];
          const nextHistory = typeof newHistoryOrFunc === "function" ? newHistoryOrFunc(currentH) : newHistoryOrFunc;
          
          let nextTitle = t.title;
          if (t.title === "Consulta Inicial" || t.title.startsWith("Nueva consulta")) {
            const firstUserMsg = Array.isArray(nextHistory) ? nextHistory.find(m => m && m.role === "user") : undefined;
            if (firstUserMsg && typeof firstUserMsg.text === "string") {
              const maxLen = 22;
              nextTitle = firstUserMsg.text.length > maxLen 
                ? firstUserMsg.text.slice(0, maxLen) + "..." 
                : firstUserMsg.text;
            }
          }

          return {
            ...t,
            title: nextTitle,
            history: Array.isArray(nextHistory) ? nextHistory : []
          };
        }
        return t;
      });
    });
  };

  // New features states
  const [editingIdx, setEditingIdx] = useState<number | null>(null);
  const [editingText, setEditingText] = useState("");
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  // ChatGPT / Gemini power-user states (Wiki-Only)
  const [responseMode, setResponseMode] = useState<TarotResponseMode>("preciso");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [threadSearch, setThreadSearch] = useState("");
  const [renamingThreadId, setRenamingThreadId] = useState<string | null>(null);
  const [renamingThreadTitle, setRenamingThreadTitle] = useState("");
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const [speakingIdx, setSpeakingIdx] = useState<number | null>(null);
  const [isRecordingVoice, setIsRecordingVoice] = useState(false);
  const [expandedStepsMap, setExpandedStepsMap] = useState<Record<number, boolean>>({});
  const [liveAgentStage, setLiveAgentStage] = useState<number>(0);
  const [adminPasswordInput, setAdminPasswordInput] = useState("");
  const [adminPasswordError, setAdminPasswordError] = useState("");

  // Animate live multi-process stage indicator while agent is working
  useEffect(() => {
    if (!isLoading) {
      setLiveAgentStage(0);
      return;
    }
    setLiveAgentStage(1);
    const t1 = window.setTimeout(() => setLiveAgentStage(2), 450);
    const t2 = window.setTimeout(() => setLiveAgentStage(3), 950);
    const t3 = window.setTimeout(() => setLiveAgentStage(4), 1550);
    const t4 = window.setTimeout(() => setLiveAgentStage(5), 2200);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
      window.clearTimeout(t4);
    };
  }, [isLoading]);

  const shouldUseEditChatEndpoint = (text: string, hasAttachment: boolean): boolean => {
    if (hasAttachment) return true;
    const norm = text.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    return /\b(entrelaza todos|reconstruye la linea|reconstruye los arboles|edicion masiva)\b/i.test(norm);
  };

  const abortControllerRef = useRef<AbortController | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const recognitionRef = useRef<any>(null);

  // Auto-resize standalone textarea like ChatGPT / Gemini
  useEffect(() => {
    if (!textareaRef.current) return;
    textareaRef.current.style.height = "auto";
    textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 180)}px`;
  }, [message]);

  // Clean up speech synthesis & recognition on unmount
  useEffect(() => {
    return () => {
      try {
        window.speechSynthesis?.cancel();
      } catch {
        // ignore
      }
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
      abortControllerRef.current?.abort();
    };
  }, []);
  
  // Multimodal file attachment
  const [attachedFile, setAttachedFile] = useState<{
    name: string;
    mimeType: string;
    base64Data: string;
    dataUrl?: string; // used for images preview
    size: number;
  } | null>(null);
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Edición directa pendiente de confirmación mediante contraseña de administrador
  const [pendingConfirmation, setPendingConfirmation] = useState<PendingEdit | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  // Scroll to bottom on updates
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [history, isLoading, isOpen, isFullscreen]);

  // Listener for opening Tarot chat with an article focus
  useEffect(() => {
    const handleOpenChat = (e: Event) => {
      const customEvent = e as CustomEvent<{
        articleTitle: string;
        articleSlug: string;
        actionText?: string;
      }>;
      const { articleTitle, articleSlug, actionText } = customEvent.detail || {};
      if (!articleTitle) {
        setIsOpen(true);
        if (actionText) {
          setMessage(actionText);
        }
        return;
      }

      setIsOpen(true);
      
      const newId = `edit-thread-${articleSlug}-${Date.now()}`;
      const prefilledPrompt = actionText || `Quiero editar el artículo "${articleTitle}" (slug: ${articleSlug}). ¿Podrías sugerirme mejoras o cambios basados en la información real?`;
      
      const newThread: ChatThread = {
        id: newId,
        title: `Editar: ${articleTitle.slice(0, 15)}...`,
        createdAt: Date.now(),
        history: [
          {
            role: "model",
            text: `<p>He cargado el tomo sagrado de <strong>${articleTitle}</strong>. He preparado mi pluma de fénix y el tintero místico para ayudarte a editar este manuscrito con total fidelidad a las fuentes.</p><p>Dime, ¿qué aspectos de este códice deseas alterar, complementar o reescribir? (Por ejemplo: <em>"Añade un párrafo sobre su origen"</em> o <em>"Reescribe el resumen de forma más poética"</em>).</p>`
          }
        ]
      };
      
      setThreads(prev => [newThread, ...prev]);
      setActiveThreadId(newId);
      setIsThreadsOpen(false);
      setMessage(prefilledPrompt);
    };

    window.addEventListener("open-tarot-chat", handleOpenChat);
    return () => window.removeEventListener("open-tarot-chat", handleOpenChat);
  }, []);

  const getSerializableCategories = () => {
    return (mergedCategories || []).map(c => ({
      id: c.id,
      name: c.name,
      slug: c.slug,
      description: c.description || "",
      color: c.color,
      parentId: c.parentId || null,
      parentSlug: c.parentSlug || null
    }));
  };

  // Handlers for managing multiple sessions
  const handleCreateNewThread = () => {
    const newId = `thread-${Date.now()}`;
    const newThread: ChatThread = {
      id: newId,
      title: `Nueva consulta #${threads.length + 1}`,
      createdAt: Date.now(),
      history: [
        {
          role: "model",
          text: "<p>Mi nombre es Tarot, gran bibliotecario de la Gran Biblioteca de Kaliria. Pues tengo todas las respuestas, pero también todas las preguntas. Por ello todo el que desea conocer ha de saber primero.</p><p>Pues bien ¿Qué deseas conocer?</p>"
        }
      ]
    };
    setThreads(prev => [newThread, ...prev]);
    setActiveThreadId(newId);
    setIsThreadsOpen(false);
    setMessage("");
    setAttachedFile(null);
    setPendingConfirmation(null);
  };

  const handleDeleteThread = (threadId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    
    if (threads.length === 1) {
      setThreads([{
        id: "default-thread",
        title: "Consulta Inicial",
        createdAt: Date.now(),
        history: [
          {
            role: "model",
            text: "<p>Mi nombre es Tarot, gran bibliotecario de la Gran Biblioteca de Kaliria. Pues tengo todas las respuestas, pero también todas las preguntas. Por ello todo el que desea conocer ha de saber primero.</p><p>Pues bien ¿Qué deseas conocer?</p>"
          }
        ]
      }]);
      setActiveThreadId("default-thread");
      return;
    }

    const nextThreads = threads.filter(t => t.id !== threadId);
    setThreads(nextThreads);

    if (activeThreadId === threadId) {
      const activeIdx = threads.findIndex(t => t.id === threadId);
      const nextActiveThread = threads[activeIdx === 0 ? 1 : activeIdx - 1];
      setActiveThreadId(nextActiveThread ? nextActiveThread.id : nextThreads[0].id);
    }
  };

  const handleTogglePinThread = (threadId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setThreads((prev) =>
      prev.map((t) => (t.id === threadId ? { ...t, pinned: !t.pinned } : t))
    );
  };

  const handleCommitRenameThread = (threadId: string) => {
    const trimmed = renamingThreadTitle.trim();
    if (trimmed) {
      setThreads((prev) =>
        prev.map((t) => (t.id === threadId ? { ...t, title: trimmed } : t))
      );
    }
    setRenamingThreadId(null);
    setRenamingThreadTitle("");
  };

  const stripHtmlToPlainText = (html: string): string => {
    const div = document.createElement("div");
    div.innerHTML = html || "";
    return (div.textContent || div.innerText || "").replace(/\n{3,}/g, "\n\n").trim();
  };

  const handleCopyMessage = async (idx: number, rawText: string) => {
    try {
      const plain = stripHtmlToPlainText(renderTarotContent(rawText || ""));
      await navigator.clipboard.writeText(plain);
      setCopiedIdx(idx);
      setTimeout(() => setCopiedIdx((prev) => (prev === idx ? null : prev)), 2000);
    } catch {
      // ignore clipboard error
    }
  };

  const handleSpeakMessage = (idx: number, rawText: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    if (speakingIdx === idx) {
      window.speechSynthesis.cancel();
      setSpeakingIdx(null);
      return;
    }
    window.speechSynthesis.cancel();
    const plain = stripHtmlToPlainText(renderTarotContent(rawText || ""));
    if (!plain) return;
    const utterance = new SpeechSynthesisUtterance(plain);
    utterance.lang = "es-ES";
    utterance.rate = 1.02;
    utterance.onend = () => setSpeakingIdx(null);
    utterance.onerror = () => setSpeakingIdx(null);
    setSpeakingIdx(idx);
    window.speechSynthesis.speak(utterance);
  };

  const handleToggleVoiceInput = () => {
    if (typeof window === "undefined") return;
    const SpeechRecognitionCtor =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognitionCtor) {
      alert("Tu navegador no soporta dictado por voz.");
      return;
    }
    if (isRecordingVoice) {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
      setIsRecordingVoice(false);
      return;
    }
    const recognition = new SpeechRecognitionCtor();
    recognition.lang = "es-ES";
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.onresult = (event: any) => {
      const transcript = event?.results?.[0]?.[0]?.transcript || "";
      if (transcript) {
        setMessage((prev) => (prev ? `${prev} ${transcript}` : transcript));
      }
    };
    recognition.onerror = () => setIsRecordingVoice(false);
    recognition.onend = () => setIsRecordingVoice(false);
    recognitionRef.current = recognition;
    setIsRecordingVoice(true);
    recognition.start();
  };

  const handleStopGeneration = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
      setIsLoading(false);
    }
  };

  const handleExportMarkdown = () => {
    const lines: string[] = [
      `# ${activeThread.title} — Tarot AI (Solo Wiki)`,
      `_Exportado el ${new Date().toLocaleString()}_`,
      "",
    ];
    history.forEach((m) => {
      lines.push(m.role === "model" ? "## Tarot AI" : "## Tú");
      lines.push(stripHtmlToPlainText(m.role === "model" ? renderTarotContent(m.text || "") : m.text));
      if (m.sources && m.sources.length > 0) {
        lines.push("");
        lines.push("**Fuentes de la Wiki:** " + m.sources.map((s) => `${s.title} (/articulo/${s.slug})`).join(" · "));
      }
      lines.push("");
    });
    const blob = new Blob([lines.join("\n")], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `tarot-ai-${activeThread.title.toLowerCase().replace(/[^a-z0-9]+/gi, "-").slice(0, 32) || "consulta"}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleRegenerateMessage = async (modelIdx: number) => {
    if (isLoading) return;
    // Find the nearest preceding user message
    let userIdx = -1;
    for (let i = modelIdx - 1; i >= 0; i--) {
      if (history[i]?.role === "user") {
        userIdx = i;
        break;
      }
    }
    if (userIdx === -1) return;
    const promptText = history[userIdx].text;
    const truncatedHistory = history.slice(0, userIdx);
    setHistory([...truncatedHistory, history[userIdx]]);
    setIsLoading(true);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      const endpoint = shouldUseEditChatEndpoint(promptText, false) ? "/api/ai/chat" : "/api/ai/agent";
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          message: promptText,
          history: truncatedHistory.slice(-10),
          clientCategories: getSerializableCategories(),
          responseMode,
          categoryFilter,
        }),
      });
      if (!response.ok) throw new Error("Error al regenerar respuesta.");
      const data = await response.json();
      const rawExtracted =
        (typeof data?.message === "string" && data.message.trim())
          ? data.message
          : (typeof data?.response === "string" && data.response.trim())
            ? data.response
            : "<p>Tarot no ha devuelto un texto legible.</p>";
      setHistory((prev) => [
        ...prev,
        {
          role: "model",
          text: extractCleanChatMessage(rawExtracted),
          suggestedAction: data.suggestedAction || null,
          executionResult: data.executionResult || null,
          sources: Array.isArray(data.sources) ? data.sources : [],
          bestiaryCards: Array.isArray(data.bestiaryCards) ? data.bestiaryCards : [],
          mapCards: Array.isArray(data.mapCards) ? data.mapCards : [],
          responseMode: data.responseMode || responseMode,
          agentSteps: Array.isArray(data.agentSteps) ? data.agentSteps : undefined,
          engineUsed: data.engineUsed,
          followUps: Array.isArray(data.followUps) ? data.followUps : undefined,
        },
      ]);
    } catch (error: any) {
      if (error?.name !== "AbortError") {
        setHistory((prev) => [
          ...prev,
          { role: "model", text: `<p class="text-red-400">Error al regenerar: ${error?.message || "Inténtalo de nuevo."}</p>` },
        ]);
      }
    } finally {
      abortControllerRef.current = null;
      setIsLoading(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 4 * 1024 * 1024) { // raised limit to 4MB for PDFs, images, docs
      alert("El archivo es demasiado pesado (máximo 4MB para análisis místico).");
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target?.result as string;
      const base64Parts = dataUrl.split(",");
      const base64Data = base64Parts[1] || "";
      
      setAttachedFile({
        name: file.name,
        mimeType: file.type || "application/octet-stream",
        base64Data: base64Data,
        dataUrl: file.type.startsWith("image/") ? dataUrl : undefined,
        size: file.size
      });
    };
    reader.onerror = () => {
      alert("No se pudo leer el archivo celestial.");
    };
    reader.readAsDataURL(file);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleEditSubmit = async (idx: number) => {
    if (!editingText.trim() || isLoading) return;

    const updatedText = editingText.trim();
    setEditingIdx(null);

    // Truncate history at this point and recreate user message
    const truncatedHistory = history.slice(0, idx);
    setHistory([...truncatedHistory, { role: "user", text: updatedText }]);
    setIsLoading(true);

    try {
      const controller = new AbortController();
      abortControllerRef.current = controller;
      const endpoint = shouldUseEditChatEndpoint(updatedText, false) ? "/api/ai/chat" : "/api/ai/agent";
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          message: updatedText,
          history: truncatedHistory.slice(-10), // Context of previous messages
          clientCategories: getSerializableCategories(),
          responseMode,
          categoryFilter
        })
      });

      if (response.ok) {
        const data = await response.json();
        const rawExtracted =
          (typeof data?.message === "string" && data.message.trim())
            ? data.message
            : (typeof data?.respuesta === "string" && data.respuesta.trim())
              ? data.respuesta
              : (typeof data?.mensaje === "string" && data.mensaje.trim())
                ? data.mensaje
                : (typeof data?.response === "string" && data.response.trim())
                  ? data.response
                  : (typeof data?.text === "string" && data.text.trim())
                    ? data.text
                    : (typeof data?.answer === "string" && data.answer.trim())
                      ? data.answer
                      : (typeof data?.content === "string" && data.content.trim())
                        ? data.content
                        : (typeof data === "string" ? data : "<p>Tarot no ha devuelto un texto legible.</p>");

        const extractedText = extractCleanChatMessage(rawExtracted);

        setHistory((prev) => [
          ...prev,
          {
            role: "model",
            text: extractedText,
            suggestedAction: data.suggestedAction || null,
            executionResult: data.executionResult || null,
            sources: Array.isArray(data.sources) ? data.sources : [],
            bestiaryCards: Array.isArray(data.bestiaryCards) ? data.bestiaryCards : [],
            mapCards: Array.isArray(data.mapCards) ? data.mapCards : [],
            responseMode: data.responseMode || responseMode,
            agentSteps: Array.isArray(data.agentSteps) ? data.agentSteps : undefined,
            engineUsed: data.engineUsed,
            followUps: Array.isArray(data.followUps) ? data.followUps : undefined
          }
        ]);

        if (data.executionResult && data.executionResult.success) {
          window.dispatchEvent(new Event("wiki-articles-updated"));
        }
      } else {
        let serverError = "Error en la conexión con el servidor.";
        try {
          const errData = await response.json();
          if (errData && (errData.error || errData.message)) {
            serverError = errData.error || errData.message;
          }
        } catch {
          // ignore
        }
        throw new Error(serverError);
      }
    } catch (error: any) {
      if (error?.name === "AbortError") return;
      console.error("Tarot Chatbot Edit Error:", error);
      setHistory((prev) => [
        ...prev,
        {
          role: "model",
          text: `<p class="text-red-400 font-medium">Error al consultar los archivos de Tarot:</p><p class="text-xs text-foreground/80 mt-1">${error.message || "Error al conectar con el servidor. Inténtalo de nuevo."}</p>`
        }
      ]);
    } finally {
      abortControllerRef.current = null;
      setIsLoading(false);
    }
  };

  const handleConfirmPendingEdit = async (pending: PendingEdit, passwordOverride?: string) => {
    const passToSend = (passwordOverride !== undefined ? passwordOverride : adminPasswordInput).trim();
    if (!passToSend) {
      setAdminPasswordError("Introduce la contraseña de administrador para confirmar.");
      return;
    }
    setAdminPasswordError("");
    setIsLoading(true);
    try {
      const response = await fetch("/api/ai/confirm-edit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          password: passToSend,
          confirmed: true,
          pendingEdit: pending
        })
      });

      const data = await response.json();
      if (response.ok && data.success) {
        setPendingConfirmation(null);
        setAdminPasswordInput("");
        setAdminPasswordError("");
        const createdSlug = data?.article?.slug || data?.executionResult?.modifiedSlugs?.[0] || pending.slug;
        const createdTitle = data?.article?.title || pending.title || createdSlug;
        setHistory((prev) => [
          ...prev,
          {
            role: "model",
            text: pending.isNew && createdSlug
              ? `<p>Artículo creado en la wiki: <a href="/articulo/${createdSlug}">${createdTitle}</a>.</p>`
              : pending.isDelete
              ? `<p>Artículo eliminado de la wiki.</p>`
              : createdSlug
              ? `<p>Artículo actualizado en la wiki: <a href="/articulo/${createdSlug}">${createdTitle}</a>.</p>`
              : `<p>Modificación aplicada con éxito en la wiki.</p>`,
            executionResult: data.executionResult || {
              success: true,
              action: pending.isBatch ? "batch_modify_articles" : pending.isNew ? "chat_direct_edit_create" : pending.isDelete ? "chat_direct_edit_delete" : "chat_direct_edit_update",
              details: pending.isBatch
                ? "Se han modificado múltiples tomos en lote según tus instrucciones."
                : `El tomo **${createdTitle}** ha sido guardado en la Dragopedia.`,
              modifiedSlugs: pending.targetSlugs || (createdSlug ? [createdSlug] : [])
            }
          }
        ]);
        window.dispatchEvent(new CustomEvent("wiki-articles-updated"));
        window.dispatchEvent(new CustomEvent("genealogy-tree-updated"));
      } else {
        setAdminPasswordError(data.error || "Contraseña de administrador incorrecta.");
      }
    } catch (err: any) {
      console.error(err);
      setAdminPasswordError("Error de conexión al verificar la contraseña.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleCancelPendingEdit = () => {
    setPendingConfirmation(null);
    setAdminPasswordInput("");
    setAdminPasswordError("");
    setHistory((prev) => [
      ...prev,
      { role: "model", text: "<p>Petición cancelada. La wiki permanece sin cambios.</p>" }
    ]);
  };

  const handleSend = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if ((!message.trim() && !attachedFile) || isLoading) return;

    const userMessage = message.trim();
    const currentAttachment = attachedFile;

    setMessage("");
    setAttachedFile(null);

    // Si hay una edición directa pendiente de confirmación, este mensaje se
    // interpreta como la confirmación/contraseña.
    if (pendingConfirmation) {
      setHistory((prev) => [...prev, { role: "user", text: userMessage }]);

      if (userMessage.trim().toUpperCase() === "CANCELAR") {
        handleCancelPendingEdit();
        return;
      }

      setIsLoading(true);
      try {
        const response = await fetch("/api/ai/confirm-edit", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            password: userMessage,
            confirmed: true,
            pendingEdit: pendingConfirmation
          })
        });

        const data = await response.json();

        if (response.ok && data.success) {
          setPendingConfirmation(null);
          setHistory((prev) => [
            ...prev,
            {
              role: "model",
              text: "<p class=\"text-primary font-medium\">Modificación aplicada con éxito en la enciclopedia real.</p>",
              executionResult: data.executionResult || null
            }
          ]);
          window.dispatchEvent(new CustomEvent("wiki-articles-updated"));
          window.dispatchEvent(new CustomEvent("genealogy-tree-updated"));
        } else {
          setHistory((prev) => [
            ...prev,
            {
              role: "model",
              text: `<p class="text-red-400 font-medium">Error al aplicar la modificación:</p><p class="text-xs text-muted-foreground mt-1">${data.error || "No se pudo aplicar el cambio."}</p>`
            }
          ]);
        }
      } catch (error: any) {
        console.error(error);
        setHistory((prev) => [
          ...prev,
          { role: "model", text: `<p class="text-red-400">Error al conectar con el servidor. Inténtalo de nuevo.</p>` }
        ]);
      } finally {
        setIsLoading(false);
      }
      return;
    }

    // Append user message with potential attachment name
    setHistory((prev) => [
      ...prev, 
      { 
        role: "user", 
        text: userMessage || `He adjuntado el pergamino "${currentAttachment?.name}" para tu análisis místico.`,
        attachedFileName: currentAttachment?.name 
      }
    ]);
    setIsLoading(true);

    try {
      const payloadAttachment = currentAttachment ? {
        name: currentAttachment.name,
        mimeType: currentAttachment.mimeType,
        base64Data: currentAttachment.base64Data
      } : null;

      const controller = new AbortController();
      abortControllerRef.current = controller;
      const endpoint = shouldUseEditChatEndpoint(userMessage, Boolean(payloadAttachment)) ? "/api/ai/chat" : "/api/ai/agent";

      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          message: userMessage,
          history: history.slice(-10), // Limit history context
          attachment: payloadAttachment,
          clientCategories: getSerializableCategories(),
          responseMode,
          categoryFilter
        })
      });

      if (response.ok) {
        const data = await response.json();
        const rawExtracted =
          (typeof data?.message === "string" && data.message.trim())
            ? data.message
            : (typeof data?.respuesta === "string" && data.respuesta.trim())
              ? data.respuesta
              : (typeof data?.mensaje === "string" && data.mensaje.trim())
                ? data.mensaje
                : (typeof data?.response === "string" && data.response.trim())
                  ? data.response
                  : (typeof data?.text === "string" && data.text.trim())
                    ? data.text
                    : (typeof data?.answer === "string" && data.answer.trim())
                      ? data.answer
                      : (typeof data?.content === "string" && data.content.trim())
                        ? data.content
                        : (typeof data === "string" ? data : "<p>Tarot no ha devuelto un texto legible.</p>");

        const extractedText = extractCleanChatMessage(rawExtracted);

        setHistory((prev) => [
          ...prev,
          {
            role: "model",
            text: extractedText,
            suggestedAction: data.suggestedAction || null,
            executionResult: data.executionResult || null,
            sources: Array.isArray(data.sources) ? data.sources : [],
            bestiaryCards: Array.isArray(data.bestiaryCards) ? data.bestiaryCards : [],
            mapCards: Array.isArray(data.mapCards) ? data.mapCards : [],
            responseMode: data.responseMode || responseMode,
            agentSteps: Array.isArray(data.agentSteps) ? data.agentSteps : undefined,
            engineUsed: data.engineUsed,
            followUps: Array.isArray(data.followUps) ? data.followUps : undefined
          }
        ]);

        if (data.pendingEdit) {
          // Registramos el cambio propuesto; queda a la espera de la contraseña
          setPendingConfirmation(data.pendingEdit);
        }

        if (data.executionResult && data.executionResult.success) {
          // Trigger instant refresh of components
          window.dispatchEvent(new Event("wiki-articles-updated"));
        }
      } else {
        let serverError = "Error en la conexión con el servidor.";
        try {
          const errData = await response.json();
          if (errData && (errData.error || errData.message)) {
            serverError = errData.error || errData.message;
          }
        } catch {
          // ignore
        }
        throw new Error(serverError);
      }
    } catch (error: any) {
      if (error?.name === "AbortError") return;
      console.error("Tarot Chatbot Send Error:", error);
      setHistory((prev) => [
        ...prev,
        {
          role: "model",
          text: `<p class="text-red-400 font-medium">Error al consultar los archivos de Tarot:</p><p class="text-xs text-foreground/80 mt-1">${error.message || "Error al conectar con el servidor. Inténtalo de nuevo."}</p>`
        }
      ]);
    } finally {
      abortControllerRef.current = null;
      setIsLoading(false);
    }
  };

  const formatCrLabel = (cr: number) => {
    if (cr === 0.125) return "1/8";
    if (cr === 0.25) return "1/4";
    if (cr === 0.5) return "1/2";
    return String(cr);
  };

  const renderRichContextCards = (msg: ChatMessage, compact = false) => {
    const hasMaps = Array.isArray(msg.mapCards) && msg.mapCards.length > 0;
    const hasBestiary = Array.isArray(msg.bestiaryCards) && msg.bestiaryCards.length > 0;
    if (!hasMaps && !hasBestiary) return null;

    return (
      <div className={`${compact ? "mt-2.5 max-w-[95%] w-full" : "mt-4 w-full"} space-y-3`}>
        {hasMaps && (
          <div className="space-y-1.5">
            <div className="text-[10px] font-heading uppercase tracking-[0.16em] text-primary/85 flex items-center gap-1.5">
              <span>Mapas del Atlas</span>
            </div>
            <div className={`grid gap-2 ${compact ? "grid-cols-1" : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"}`}>
              {msg.mapCards!.map((mp) => (
                <button
                  key={mp.id}
                  type="button"
                  onClick={() => {
                    window.location.href = mp.url;
                    if (!standalone) setIsOpen(false);
                  }}
                  className="group flex items-center gap-3 p-2 rounded-xl border border-primary/20 bg-[#081120]/90 hover:border-primary/55 hover:bg-primary/10 text-left transition-all cursor-pointer overflow-hidden"
                >
                  {mp.cover_image ? (
                    <img
                      src={mp.cover_image}
                      alt={mp.name}
                      loading="lazy"
                      className="w-14 h-12 rounded-lg object-cover border border-white/10 shrink-0 group-hover:scale-105 transition-transform"
                    />
                  ) : (
                    <div className="w-14 h-12 rounded-lg bg-[#050911] border border-primary/20 flex items-center justify-center text-[10px] font-heading text-primary/70 shrink-0">
                      MAPA
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="font-heading text-xs uppercase tracking-wider text-slate-100 group-hover:text-primary truncate">
                      {mp.name}
                    </div>
                    <div className="text-[10px] text-slate-400 truncate mt-0.5">
                      {mp.folder_name || "Atlas de Kaliria"}
                      {typeof mp.pins_count === "number" && mp.pins_count > 0 ? ` · ${mp.pins_count} puntos` : ""}
                    </div>
                    <div className="text-[10px] font-heading uppercase tracking-wider text-primary/80 mt-0.5">
                      Abrir mapa →
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {hasBestiary && (
          <div className="space-y-1.5">
            <div className="text-[10px] font-heading uppercase tracking-[0.16em] text-primary/85 flex items-center gap-1.5">
              <span>Criaturas del Bestiario D&amp;D</span>
            </div>
            <div className={`grid gap-2 ${compact ? "grid-cols-1" : "grid-cols-1 sm:grid-cols-2"}`}>
              {msg.bestiaryCards!.map((cr) => (
                <button
                  key={cr.index}
                  type="button"
                  onClick={() => {
                    navigate(`/bestiario/${cr.index}`);
                    if (!standalone) setIsOpen(false);
                  }}
                  className="group flex items-center gap-3 p-2 rounded-xl border border-primary/20 bg-[#081120]/90 hover:border-primary/55 hover:bg-primary/10 text-left transition-all cursor-pointer overflow-hidden"
                >
                  <div className="w-12 h-12 rounded-lg bg-[#050911] border border-white/10 overflow-hidden shrink-0 flex items-center justify-center">
                    {cr.image_url ? (
                      <img
                        src={cr.image_url}
                        alt={cr.name_es}
                        loading="lazy"
                        onError={(e) => {
                          const img = e.currentTarget;
                          if (cr.fallback_image_url && img.src !== cr.fallback_image_url) {
                            img.src = cr.fallback_image_url;
                          } else {
                            img.style.display = "none";
                          }
                        }}
                        className="w-full h-full object-contain p-0.5 group-hover:scale-105 transition-transform"
                      />
                    ) : (
                      <span className="text-[9px] font-heading text-primary/70">D&amp;D</span>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="font-heading text-xs uppercase tracking-wider text-slate-100 group-hover:text-primary truncate">
                        {cr.name_es}
                      </span>
                      <span className="shrink-0 px-1.5 py-0.5 rounded bg-primary/15 border border-primary/25 text-[9px] font-heading text-primary">
                        VD {formatCrLabel(cr.cr)}
                      </span>
                    </div>
                    <div className="text-[10px] text-slate-400 truncate mt-0.5">
                      {cr.type_es} · CA {cr.ac} · PG {cr.hp}
                      {cr.source ? ` · ${cr.source}` : ""}
                    </div>
                    {cr.environment_es && cr.environment_es.length > 0 && (
                      <div className="text-[10px] text-slate-500 truncate mt-0.5">
                        Hábitat: {cr.environment_es.join(", ")}
                      </div>
                    )}
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  };

  // Intercept anchor clicks inside rendered HTML
  const handleContentClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    const anchor = target.closest("a");
    if (anchor) {
      const href = anchor.getAttribute("href");
      if (href && href.startsWith("/")) {
        e.preventDefault();
        navigate(href);
        setIsOpen(false); // Close chatbot upon clicking internal links
      }
    }
  };

  // Perform Suggested Actions
  const handleActionClick = (action?: SuggestedAction | null) => {
    if (!action) return;
    const payload = action.payload || {};
    if (action.type === "create_article") {
      navigate("/nuevo", { state: { draft: payload } });
      setIsOpen(false);
    } else if (action.type === "view_article" && payload.slug) {
      navigate(`/articulo/${payload.slug}`);
      setIsOpen(false);
    } else if (action.type === "view_graph") {
      setInlineGraphTarget({
        isOpen: true,
        graphType: (payload.graphType as any) || "cosmos",
        star: payload.star,
        pillar: payload.pillar
      });
    }
  };

  const renderInlineGraphModal = () => {
    if (!inlineGraphTarget?.isOpen) return null;
    const { graphType, star, pillar } = inlineGraphTarget;
    const iframeSrc = `/grafos?tab=${graphType}${star ? `&star=${encodeURIComponent(star)}` : ""}${pillar ? `&pillar=${encodeURIComponent(pillar)}` : ""}`;

    return (
      <div className="fixed inset-0 z-[10000] bg-black/85 backdrop-blur-md flex flex-col items-center justify-center p-2 sm:p-4 animate-in fade-in duration-200">
        <div className="w-full max-w-6xl h-[90vh] bg-[#06080e] border border-cyan-500/40 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
          {/* Modal Header */}
          <div className="px-4 py-3 bg-[#0c1222] border-b border-border/80 flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-cyan-500/20 text-cyan-400 border border-cyan-500/30">
                <Orbit className="w-4 h-4 animate-spin-slow" />
              </div>
              <div>
                <h3 className="text-xs sm:text-sm font-semibold text-foreground flex items-center gap-2 flex-wrap">
                  <span>{graphType === "magias" ? "Magias Primordiales: Los 6 Polos" : "Grafo del Cosmos: Cartografía Celeste"}</span>
                  {star && (
                    <span className="text-[11px] px-2 py-0.5 rounded-full bg-cyan-950/80 text-cyan-300 border border-cyan-500/40 font-mono">
                      Astro: {star}
                    </span>
                  )}
                  {pillar && (
                    <span className="text-[11px] px-2 py-0.5 rounded-full bg-purple-950/80 text-purple-300 border border-purple-500/40 font-mono">
                      Polo: {pillar}
                    </span>
                  )}
                </h3>
                <p className="text-[10px] text-muted-foreground hidden sm:block">
                  Exploración interactiva en tiempo real enlazada con Tarot AI
                </p>
              </div>
            </div>

            {/* Controls */}
            <div className="flex items-center gap-2">
              <div className="flex items-center bg-black/50 p-1 rounded-xl border border-border/60 text-xs">
                <button
                  type="button"
                  onClick={() => setInlineGraphTarget(prev => prev ? { ...prev, graphType: "cosmos" } : null)}
                  className={`px-3 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                    graphType === "cosmos"
                      ? "bg-cyan-500 text-black font-semibold shadow"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Cosmos
                </button>
                <button
                  type="button"
                  onClick={() => setInlineGraphTarget(prev => prev ? { ...prev, graphType: "magias" } : null)}
                  className={`px-3 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                    graphType === "magias"
                      ? "bg-purple-600 text-white font-semibold shadow"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Magias
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  navigate(iframeSrc);
                  setInlineGraphTarget(null);
                }}
                className="p-2 rounded-xl border border-border/80 hover:border-primary/50 text-muted-foreground hover:text-foreground bg-secondary/40 transition-colors cursor-pointer"
                title="Abrir a pantalla completa en la wiki"
              >
                <ExternalLink className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => setInlineGraphTarget(null)}
                className="p-2 rounded-xl border border-border/80 hover:border-red-500/50 text-muted-foreground hover:text-red-400 bg-secondary/40 transition-colors cursor-pointer"
                title="Cerrar y volver a la conversación"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Live Iframe */}
          <div className="flex-1 w-full h-full relative bg-[#06080e]">
            <iframe
              src={iframeSrc}
              title="Grafo Interactivo en Tarot Chatbot"
              className="w-full h-full border-0"
            />
          </div>
        </div>
      </div>
    );
  };

  const renderInnerContent = () => {
    return (
      <div className="flex-1 flex flex-col min-h-0 relative">
        {/* Header */}
        <div className="px-4 py-3 border-b border-border/80 flex items-center justify-between bg-secondary/30 relative shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="relative">
              <div className="w-10 h-10 rounded-full border border-primary/30 flex items-center justify-center bg-primary/5 animate-pulse-slow">
                <TarotAISeal className="w-8 h-8" />
              </div>
              {/* Flashing Online Jewel */}
              <div className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-500 border border-card animate-ping" />
              <div className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-500 border border-card" />
            </div>
            <div>
              <h3 className="font-heading font-semibold text-xs text-foreground flex items-center gap-1">
                Tarot AI
                <TarotLogo className="w-3 h-3 text-primary animate-pulse" />
              </h3>
              <p className="text-[10px] text-muted-foreground">Gran Bibliotecario de Kaliria</p>
            </div>
          </div>
          
          <div className="flex items-center gap-1.5">
            {standalone && (
              <button
                type="button"
                onClick={() => navigate("/dragopedia")}
                className="px-2.5 py-1 rounded-md text-[10px] font-semibold bg-secondary hover:bg-secondary/80 text-foreground border border-border/50 transition-colors flex items-center gap-1.5 mr-2"
              >
                <ArrowLeft className="w-3 h-3" />
                <span>Volver a la Dracopedia</span>
              </button>
            )}


            {/* History Threads Toggle Button */}
            <button
              type="button"
              onClick={() => setIsThreadsOpen(!isThreadsOpen)}
              className={`p-1.5 rounded-md border transition-all ${
                isThreadsOpen 
                  ? "text-primary bg-primary/10 border-primary/30 shadow-sm" 
                  : "text-muted-foreground border-transparent hover:text-foreground hover:bg-secondary/60"
              }`}
              title="Historial de consultas (Caché)"
            >
              <History className="w-4 h-4" />
            </button>

            {!standalone && (
              <>
                {/* External Standalone Chat Page Button */}
                <button
                  type="button"
                  onClick={() => {
                    navigate("/tarot-chat");
                    setIsOpen(false);
                  }}
                  className="p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-secondary/60 transition-colors"
                  title="Abrir en pantalla completa dedicada"
                >
                  <ExternalLink className="w-4.5 h-4.5" />
                </button>

                {/* Fullscreen Toggle Button */}
                <button
                  type="button"
                  onClick={() => setIsFullscreen(!isFullscreen)}
                  className="p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-secondary/60 transition-colors"
                  title={isFullscreen ? "Restaurar tamaño" : "Pantalla completa"}
                >
                  {isFullscreen ? (
                    <Minimize2 className="w-4 h-4" />
                  ) : (
                    <Maximize2 className="w-4 h-4" />
                  )}
                </button>

                {/* Close Button */}
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-secondary/60 transition-colors"
                  title="Minimizar archivero"
                >
                  <X className="w-4 h-4" />
                </button>
              </>
            )}
          </div>
        </div>

        {/* Sidebar de Chats/Hilos */}
        <AnimatePresence>
          {isThreadsOpen && (
            <>
              {/* Backdrop overlay */}
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 0.4 }}
                exit={{ opacity: 0 }}
                onClick={() => setIsThreadsOpen(false)}
                className="absolute inset-0 bg-background/80 backdrop-blur-sm z-30"
              />
              {/* Sliding Panel */}
              <motion.div
                initial={{ x: "-100%" }}
                animate={{ x: 0 }}
                exit={{ x: "-100%" }}
                transition={{ type: "spring", damping: 25, stiffness: 200 }}
                className="absolute left-0 top-[53px] bottom-0 w-64 bg-secondary/95 border-r border-primary/20 z-40 flex flex-col shadow-2xl backdrop-blur-md"
              >
                {/* Sidebar Header */}
                <div className="p-3 border-b border-border flex items-center justify-between bg-card/50">
                  <h4 className="font-heading font-semibold text-xs text-foreground flex items-center gap-1.5">
                    <History className="w-3.5 h-3.5 text-primary" />
                    Historial de Consultas
                  </h4>
                  <button
                    type="button"
                    onClick={() => setIsThreadsOpen(false)}
                    className="p-1 rounded hover:bg-secondary/80 text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* New Chat Button */}
                <div className="p-3">
                  <button
                    type="button"
                    onClick={handleCreateNewThread}
                    className="w-full py-2 px-3 rounded-xl bg-primary/10 hover:bg-primary/20 border border-primary/30 text-xs font-semibold text-primary flex items-center justify-center gap-1.5 transition-all cursor-pointer group"
                  >
                    <Plus className="w-4 h-4 transition-transform group-hover:rotate-90 duration-300" />
                    Nueva Consulta
                  </button>
                </div>

                {/* Threads List */}
                <div className="flex-1 overflow-y-auto px-2 pb-3 space-y-1.5 scrollbar-thin">
                  {threads.map((thread) => {
                    const isActive = thread.id === activeThreadId;
                    return (
                      <div
                        key={thread.id}
                        onClick={() => {
                          setActiveThreadId(thread.id);
                          setIsThreadsOpen(false);
                        }}
                        className={`w-full text-left p-2.5 rounded-xl border flex items-center justify-between gap-2 cursor-pointer transition-all ${
                          isActive
                            ? "bg-primary/15 border-primary/35 text-foreground shadow-sm"
                            : "bg-card/40 border-border/50 hover:bg-secondary/50 text-muted-foreground hover:text-foreground hover:border-primary/10"
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0 flex-1">
                          <MessageSquare className={`w-3.5 h-3.5 shrink-0 ${isActive ? "text-primary animate-pulse" : "text-muted-foreground"}`} />
                          <span className="text-xs truncate font-medium">{thread.title}</span>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => handleDeleteThread(thread.id, e)}
                          className="p-1 rounded text-muted-foreground hover:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer shrink-0"
                          title="Borrar consulta"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </motion.div>
            </>
          )}
        </AnimatePresence>

        {/* Chat Messages Viewport */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4 min-h-0" onClick={handleContentClick}>
          {history.map((msg, idx) => {
            const isModel = msg.role === "model";
            return (
              <div
                key={idx}
                className={`flex flex-col ${isModel ? "items-start" : "items-end"}`}
              >
                {/* Role Label & Edit Button */}
                <div className="flex items-center gap-1.5 mb-1 px-1">
                  <span className="text-[9px] uppercase tracking-wider text-muted-foreground">
                    {isModel ? "Tarot AI" : "Tú"}
                  </span>
                  {!isModel && editingIdx !== idx && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingIdx(idx);
                        setEditingText(msg.text);
                      }}
                      className="text-muted-foreground hover:text-primary transition-colors p-0.5 rounded cursor-pointer"
                      title="Editar consulta"
                    >
                      <Edit2 className="w-2.5 h-2.5" />
                    </button>
                  )}
                </div>

                {/* Message Bubble or Inline Editor */}
                {!isModel && editingIdx === idx ? (
                  <div className="w-full max-w-[85%] bg-secondary/50 border border-primary/25 rounded-2xl p-2.5 space-y-2 mt-1 rounded-tr-none text-left">
                    <textarea
                      value={editingText}
                      onChange={(e) => setEditingText(e.target.value)}
                      className="w-full text-xs bg-background border border-border focus:border-primary/45 rounded-xl p-2 outline-none text-foreground resize-none min-h-[60px]"
                      rows={3}
                      disabled={isLoading}
                    />
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => setEditingIdx(null)}
                        className="px-2 py-1 rounded-lg border border-border text-[10px] text-muted-foreground hover:text-foreground hover:bg-secondary/60 transition-colors flex items-center gap-1 cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                        <span>Cancelar</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleEditSubmit(idx)}
                        disabled={!editingText.trim() || isLoading}
                        className="px-2.5 py-1 rounded-lg bg-primary text-primary-foreground font-semibold text-[10px] hover:bg-primary/90 transition-colors flex items-center gap-1 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                      >
                        <Check className="w-3 h-3" />
                        <span>Reenviar</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div
                    className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed transition-all ${
                      isModel
                        ? "bg-secondary/40 border border-primary/10 text-foreground rounded-tl-none select-text markdown-body"
                        : "bg-primary/15 border border-primary/25 text-foreground rounded-tr-none select-text text-left"
                    }`}
                  >
                    {isModel ? (
                      <div 
                        className="space-y-2 prose prose-invert prose-xs max-w-none [&>p]:leading-relaxed [&>p]:mb-2 [&_a]:text-primary [&_a]:underline [&_a]:font-medium"
                        dangerouslySetInnerHTML={{ __html: renderTarotContent(msg.text || "") }} 
                      />
                    ) : (
                      <div className="space-y-1.5">
                        <p className="whitespace-pre-wrap">{msg.text}</p>
                        {msg.attachedFileName && (
                          <div className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-primary/20 text-[9.5px] font-mono text-primary border border-primary/20 max-w-full">
                            <FileText className="w-3 h-3 shrink-0" />
                            <span className="truncate">{msg.attachedFileName}</span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* Action Suggestion Card */}
                {isModel && msg.suggestedAction && (
                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => handleActionClick(msg.suggestedAction)}
                    className="mt-2 text-left p-3.5 max-w-[85%] rounded-xl bg-primary/10 hover:bg-primary/15 border border-primary/30 shadow-sm flex items-start gap-3 transition-all cursor-pointer group"
                  >
                    {msg.suggestedAction.type === "view_graph" ? (
                      <div className="p-2 rounded-lg bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 group-hover:bg-cyan-500/30 transition-colors shrink-0">
                        <Orbit className="w-4 h-4 text-cyan-400" />
                      </div>
                    ) : msg.suggestedAction.type === "create_article" ? (
                      <div className="p-2 rounded-lg bg-primary/20 text-primary border border-primary/30 group-hover:bg-primary/30 transition-colors shrink-0">
                        <FilePlus className="w-4 h-4" />
                      </div>
                    ) : (
                      <div className="p-2 rounded-lg bg-secondary/50 text-foreground/80 border border-border shrink-0">
                        <BookOpen className="w-4 h-4" />
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <p className="text-[10px] font-bold text-primary uppercase tracking-wide">
                        {msg.suggestedAction.type === "view_graph" ? "Exploración en el Grafo" : "Acción recomendada"}
                      </p>
                      <h4 className="text-xs font-semibold text-foreground mt-0.5 truncate group-hover:text-primary transition-colors">
                        {msg.suggestedAction.title || "Ver elemento"}
                      </h4>
                      {msg.suggestedAction.payload?.star && (
                        <p className="text-[10px] text-cyan-300 mt-0.5 truncate">
                          Astro estelar: {msg.suggestedAction.payload.star}
                        </p>
                      )}
                      {msg.suggestedAction.payload?.pillar && (
                        <p className="text-[10px] text-purple-300 mt-0.5 truncate">
                          Polo Primordial: {msg.suggestedAction.payload.pillar}
                        </p>
                      )}
                      {msg.suggestedAction.payload?.title && !msg.suggestedAction.payload?.star && !msg.suggestedAction.payload?.pillar && (
                        <p className="text-[10px] text-muted-foreground mt-0.5 truncate">
                          Título: {msg.suggestedAction.payload.title} • {msg.suggestedAction.payload.category || "General"}
                        </p>
                      )}
                    </div>
                  </motion.button>
                )}

                {/* Execution Result Log Box */}
                {isModel && msg.executionResult && (
                  <div className="mt-2 text-left p-3.5 max-w-[85%] rounded-xl bg-primary/5 hover:bg-primary/10 border border-primary/25 shadow-sm space-y-2 transition-all">
                    <div className="flex items-center gap-1.5 text-primary">
                      <TarotLogo className="w-3.5 h-3.5 animate-pulse" />
                      <p className="text-[10px] font-bold uppercase tracking-wider">Modificación de Archivo Completada</p>
                    </div>
                    <div className="text-[11px] text-foreground/90 space-y-1">
                      <div 
                        className="prose prose-invert prose-xs leading-relaxed max-w-none text-muted-foreground [&_strong]:text-foreground [&_a]:text-primary" 
                        dangerouslySetInnerHTML={{ __html: renderTarotContent(msg.executionResult.details || "") }} 
                      />
                    </div>
                    {msg.executionResult.modifiedSlugs && msg.executionResult.modifiedSlugs.length > 0 && (
                      <div className="pt-2 border-t border-primary/15">
                        <p className="text-[9px] uppercase tracking-wider text-muted-foreground mb-1.5 font-bold">Tomos Modificados:</p>
                        <div className="flex flex-wrap gap-1">
                          {msg.executionResult.modifiedSlugs.map((slug) => (
                            <button
                              key={slug}
                              onClick={() => {
                                navigate(`/articulo/${slug}`);
                                if (!standalone) setIsOpen(false);
                              }}
                              className="px-2 py-1 rounded-md text-[10px] bg-secondary hover:bg-secondary/80 border border-border hover:border-primary/40 text-primary transition-all cursor-pointer font-medium"
                            >
                              {slug}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {!isUser && renderRichContextCards(msg, true)}
              </div>
            );
          })}

          {/* Typing Loader Indicator */}
          {isLoading && (
            <div className="flex flex-col items-start animate-fadeIn">
              <span className="text-[9px] uppercase tracking-wider text-muted-foreground mb-1 px-1">Tarot AI</span>
              <div className="bg-secondary/30 border border-primary/10 rounded-2xl rounded-tl-none px-4 py-3 flex items-center gap-2.5 text-xs text-muted-foreground animate-pulse">
                <Loader2 className="w-3.5 h-3.5 text-primary animate-spin" />
                <span>Consultando los viejos pergaminos...</span>
              </div>
            </div>
          )}
          
          <div ref={messagesEndRef} />
        </div>

        {/* Attached File Preview Chip */}
        {attachedFile && (
          <div className="mx-3 my-1 p-2 rounded-xl bg-primary/5 border border-primary/20 flex items-center justify-between text-[11px] text-muted-foreground animate-fadeIn gap-3 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              {attachedFile.dataUrl ? (
                <img 
                  src={attachedFile.dataUrl} 
                  alt="Vista previa" 
                  className="w-8 h-8 rounded-lg object-cover border border-primary/30 shrink-0"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <FileText className="w-3.5 h-3.5 text-primary shrink-0" />
              )}
              <div className="flex flex-col min-w-0">
                <span className="truncate font-medium text-foreground text-[10px]">{attachedFile.name}</span>
                <span className="text-[9px] text-muted-foreground">({(attachedFile.size / 1024).toFixed(1)} KB)</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setAttachedFile(null)}
              className="p-1 rounded-full hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors cursor-pointer shrink-0"
              title="Eliminar adjunto"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        )}

        {/* Pending Edit Action Card */}
        {pendingConfirmation && (
          <div className="mx-3 mb-2 p-3 rounded-xl bg-primary/10 border border-primary/40 shadow-sm flex flex-col gap-2 shrink-0 animate-in fade-in slide-in-from-bottom-2 duration-150">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 font-bold text-xs text-primary">
                <Sparkles className="w-3.5 h-3.5 text-primary shrink-0" />
                <span>
                  {pendingConfirmation.isBatch
                    ? "Modificación masiva en lote"
                    : pendingConfirmation.isNew
                    ? "Nuevo tomo preparado"
                    : pendingConfirmation.isDelete
                    ? "Confirmar borrado de tomo"
                    : "Modificación lista para el tomo real"}
                </span>
              </div>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-primary/20 text-primary border border-primary/30 max-w-[140px] truncate">
                {pendingConfirmation.isBatch
                  ? (pendingConfirmation.category ? `Cat: ${pendingConfirmation.category}` : pendingConfirmation.targetSlugs?.length ? `${pendingConfirmation.targetSlugs.length} tomos` : "Múltiples tomos")
                  : (pendingConfirmation.slug || pendingConfirmation.title)}
              </span>
            </div>
            <p className="text-xs text-foreground/90 line-clamp-2">
              {pendingConfirmation.instructions || pendingConfirmation.changeInstructions || pendingConfirmation.summary || pendingConfirmation.title || "Aplicar cambios directamente sobre los artículos oficiales."}
            </p>
            <div className="flex flex-col gap-2 pt-0.5">
              <input
                type="password"
                value={adminPasswordInput}
                onChange={(e) => {
                  setAdminPasswordInput(e.target.value);
                  if (adminPasswordError) setAdminPasswordError("");
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleConfirmPendingEdit(pendingConfirmation);
                  }
                }}
                placeholder="Contraseña de admin..."
                disabled={isLoading}
                className="w-full h-8 px-2.5 rounded-lg bg-[#05080f] border border-white/[0.12] focus:border-[#d4a853]/60 text-xs text-foreground placeholder:text-muted-foreground/50 outline-none"
              />
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={isLoading || !adminPasswordInput.trim()}
                  onClick={() => handleConfirmPendingEdit(pendingConfirmation)}
                  className="flex-1 py-1.5 px-3 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold shadow transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>
                    {pendingConfirmation.isBatch
                      ? "Autorizar lote"
                      : pendingConfirmation.isDelete
                      ? "Autorizar borrado"
                      : pendingConfirmation.isNew
                      ? "Autorizar y crear"
                      : "Autorizar y guardar"}
                  </span>
                </button>
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={handleCancelPendingEdit}
                  className="py-1.5 px-3 rounded-lg bg-secondary hover:bg-secondary/80 text-muted-foreground hover:text-foreground text-xs font-medium border border-border transition-all flex items-center justify-center gap-1 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Descartar</span>
                </button>
              </div>
              {adminPasswordError && (
                <p className="text-[11px] text-red-400 font-medium">{adminPasswordError}</p>
              )}
            </div>
          </div>
        )}

        {/* Input Footer Form */}
        <form onSubmit={handleSend} className="p-3 border-t border-border/60 bg-secondary/10 flex items-center gap-2 relative shrink-0">
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileChange}
            accept="image/*,.pdf,.doc,.docx,.txt,.md,.json,.js,.ts,.html,.css,.xml,.yaml,.yml"
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="p-2.5 rounded-xl border border-border/80 hover:border-primary/45 hover:bg-secondary/40 text-muted-foreground hover:text-foreground transition-all shrink-0 cursor-pointer"
            title="Adjuntar manuscrito (Imagen, PDF, Word, Texto...)"
            disabled={isLoading}
          >
            <Paperclip className="w-3.5 h-3.5" />
          </button>

          <input
            type="text"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder={
              pendingConfirmation
                ? "Escribe 'confirmar' (o 'cancelar')..."
                : "Pregunta a Tarot, o pídele editar un tomo..."
            }
            className={`flex-1 text-xs bg-background border rounded-xl px-3 py-2.5 outline-none text-foreground placeholder:text-muted-foreground/60 transition-colors ${
              pendingConfirmation ? "border-primary/60 focus:border-primary" : "border-border/80 focus:border-primary/45"
            }`}
            disabled={isLoading}
          />
          <button
            type="submit"
            disabled={(!message.trim() && !attachedFile) || isLoading}
            className="p-2.5 rounded-xl bg-primary hover:bg-primary/95 text-primary-foreground disabled:opacity-40 disabled:cursor-not-allowed transition-all flex items-center justify-center shrink-0"
            title="Enviar consulta"
          >
            <Send className="w-3.5 h-3.5" />
          </button>
        </form>
      </div>
    );
  };

  const renderStandaloneSidebar = (isMobile = false) => {
    return (
      <div className="flex flex-col h-full min-h-0 relative">
        {/* Sidebar Header */}
        <div className="p-4 border-b border-border/40 flex items-center gap-2.5 bg-[#101216]">
          <div className="w-8 h-8 rounded-full border border-primary/20 flex items-center justify-center bg-primary/5">
            <TarotAISeal className="w-6 h-6" />
          </div>
          <div>
            <h4 className="font-heading font-semibold text-xs text-foreground flex items-center gap-1">
              Kaliria Tarot AI
              <TarotLogo className="w-3 h-3 text-primary" />
            </h4>
            <p className="text-[10px] text-muted-foreground font-mono">Archivos Históricos</p>
          </div>
        </div>

        {/* New Chat Button & Thread Search */}
        <div className="p-3 space-y-2.5">
          <button
            type="button"
            onClick={() => {
              handleCreateNewThread();
              if (isMobile) setIsMobileSidebarOpen(false);
            }}
            className="aaa-shimmer-btn w-full py-2.5 px-3 rounded-xl bg-primary text-primary-foreground text-[11px] font-heading font-bold uppercase tracking-[0.14em] flex items-center justify-center gap-2 transition-all cursor-pointer group shadow-lg shadow-primary/20"
          >
            <Plus className="w-3.5 h-3.5 transition-transform group-hover:rotate-90 duration-300" />
            <span>Nueva Consulta</span>
          </button>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-muted-foreground/60 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={threadSearch}
              onChange={(e) => setThreadSearch(e.target.value)}
              placeholder="Buscar en chats..."
              className="w-full h-8 pl-8 pr-3 rounded-lg bg-[#05080f] border border-white/[0.08] focus:border-[#d4a853]/45 text-[11px] text-foreground placeholder:text-muted-foreground/50 outline-none transition-all"
            />
          </div>
        </div>

        {/* Threads List (Pinned + Recent) */}
        <div className="flex-1 overflow-y-auto px-3 pb-4 space-y-3 scrollbar-thin">
          {(() => {
            const q = threadSearch.trim().toLowerCase();
            const filtered = threads.filter((t) => {
              if (!q) return true;
              if (t.title.toLowerCase().includes(q)) return true;
              return t.history.some((m) => (m.text || "").toLowerCase().includes(q));
            });
            const pinnedList = filtered.filter((t) => t.pinned);
            const recentList = filtered.filter((t) => !t.pinned);

            const renderThreadRow = (thread: ChatThread) => {
              const isActive = thread.id === activeThreadId;
              const isRenaming = renamingThreadId === thread.id;
              return (
                <div
                  key={thread.id}
                  onClick={() => {
                    if (isRenaming) return;
                    setActiveThreadId(thread.id);
                    if (isMobile) setIsMobileSidebarOpen(false);
                  }}
                  className={`group/thread relative w-full text-left px-3 py-2 rounded-xl border flex items-center justify-between gap-2 cursor-pointer transition-all ${
                    isActive
                      ? "bg-white/[0.05] border-[#d4a853]/35 text-foreground shadow-sm"
                      : "bg-transparent border-transparent hover:bg-white/[0.03] text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="tarot-active-thread"
                      transition={{ type: "spring", stiffness: 380, damping: 32 }}
                      className="absolute left-0 top-2 bottom-2 w-[2px] rounded-full bg-[#d4a853]"
                    />
                  )}
                  <div className="flex items-center gap-2 min-w-0 flex-1 pl-1">
                    <span
                      className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                        thread.pinned ? "bg-[#d4a853]" : isActive ? "bg-[#e5c174]" : "bg-white/20"
                      }`}
                    />
                    {isRenaming ? (
                      <input
                        autoFocus
                        type="text"
                        value={renamingThreadTitle}
                        onChange={(e) => setRenamingThreadTitle(e.target.value)}
                        onBlur={() => handleCommitRenameThread(thread.id)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") handleCommitRenameThread(thread.id);
                          if (e.key === "Escape") setRenamingThreadId(null);
                        }}
                        onClick={(e) => e.stopPropagation()}
                        className="w-full bg-[#05080f] border border-[#d4a853]/50 rounded px-1.5 py-0.5 text-xs text-foreground outline-none"
                      />
                    ) : (
                      <span className="text-xs truncate font-medium">{thread.title}</span>
                    )}
                  </div>
                  {!isRenaming && (
                    <div className="flex items-center gap-0.5 opacity-0 group-hover/thread:opacity-100 transition-opacity shrink-0">
                      <button
                        type="button"
                        onClick={(e) => handleTogglePinThread(thread.id, e)}
                        className={`p-1 rounded transition-colors cursor-pointer ${
                          thread.pinned
                            ? "text-[#e5c174] hover:bg-[#d4a853]/15"
                            : "text-muted-foreground/60 hover:text-[#e5c174] hover:bg-white/[0.06]"
                        }`}
                        title={thread.pinned ? "Desfijar" : "Fijar chat"}
                      >
                        <Pin className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setRenamingThreadId(thread.id);
                          setRenamingThreadTitle(thread.title);
                        }}
                        className="p-1 rounded text-muted-foreground/60 hover:text-foreground hover:bg-white/[0.06] transition-colors cursor-pointer"
                        title="Renombrar"
                      >
                        <Edit2 className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => handleDeleteThread(thread.id, e)}
                        className="p-1 rounded text-muted-foreground/60 hover:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer"
                        title="Borrar consulta"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                </div>
              );
            };

            return (
              <>
                {pinnedList.length > 0 && (
                  <div className="space-y-1">
                    <p className="px-2 pb-1 text-[9px] font-heading font-semibold uppercase tracking-[0.22em] text-[#d4a853]/80">
                      Fijados
                    </p>
                    {pinnedList.map(renderThreadRow)}
                  </div>
                )}
                <div className="space-y-1">
                  <p className="px-2 pb-1 text-[9px] font-heading font-semibold uppercase tracking-[0.22em] text-muted-foreground/70">
                    Recientes
                  </p>
                  {recentList.length > 0 ? (
                    recentList.map(renderThreadRow)
                  ) : (
                    <p className="px-2 py-2 text-[11px] text-muted-foreground/50 italic">
                      Sin coincidencias.
                    </p>
                  )}
                </div>
              </>
            );
          })()}
        </div>

        {/* Sidebar Footer Operations */}
        <div className="p-3 border-t border-white/[0.07] bg-[#060911] space-y-1">
          <button
            type="button"
            onClick={handleExportMarkdown}
            className="w-full py-2 px-3 rounded-lg hover:bg-white/[0.04] text-[10px] font-heading font-semibold uppercase tracking-[0.14em] text-muted-foreground hover:text-foreground flex items-center gap-2.5 transition-all cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-primary/80" />
            <span>Exportar Chat (.md)</span>
          </button>

          <button
            type="button"
            onClick={() => {
              navigate("/tarot-ai");
              if (isMobile) setIsMobileSidebarOpen(false);
            }}
            className="w-full py-2 px-3 rounded-lg hover:bg-white/[0.04] border border-transparent hover:border-[#d4a853]/30 text-[10px] font-heading font-semibold uppercase tracking-[0.14em] text-muted-foreground hover:text-[#e5c174] flex items-center gap-2.5 transition-all cursor-pointer"
          >
            <TarotLogo className="w-3.5 h-3.5 text-[#d4a853]" />
            <span>Escriba de Tarot AI</span>
          </button>

          <button
            type="button"
            onClick={() => {
              navigate("/dragopedia");
              if (isMobile) setIsMobileSidebarOpen(false);
            }}
            className="w-full py-2 px-3 rounded-lg hover:bg-white/[0.04] text-[10px] font-heading font-semibold uppercase tracking-[0.14em] text-muted-foreground hover:text-foreground flex items-center gap-2.5 transition-all cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-muted-foreground" />
            <span>Volver a Dracopedia</span>
          </button>
        </div>
      </div>
    );
  };

  if (standalone) {
    return (
      <div id="tarot-standalone" className="w-full h-screen bg-[#05080f] text-foreground flex overflow-hidden font-body relative">
        {/* Ambient Obsidian / Gold / Cyan Atmospheric Vignette */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0"
          style={{
            background:
              "radial-gradient(ellipse 70% 50% at 60% 0%, rgba(45, 212, 191, 0.055) 0%, transparent 65%), radial-gradient(ellipse 55% 45% at 85% 95%, rgba(212, 168, 83, 0.05) 0%, transparent 60%)",
          }}
        />
        
        {/* Desktop Sidebar */}
        <div className="hidden md:flex w-72 bg-[#070b14]/95 backdrop-blur-xl border-r border-white/[0.07] flex-col h-full shrink-0 relative z-20">
          {renderStandaloneSidebar()}
        </div>

        {/* Mobile Sidebar (Drawer overlay) */}
        <AnimatePresence>
          {isMobileSidebarOpen && (
            <>
              {/* Backdrop */}
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 0.6 }}
                exit={{ opacity: 0 }}
                onClick={() => setIsMobileSidebarOpen(false)}
                className="fixed inset-0 bg-black/80 backdrop-blur-sm z-40 md:hidden"
              />
              {/* Sliding Panel */}
              <motion.div
                initial={{ x: "-100%" }}
                animate={{ x: 0 }}
                exit={{ x: "-100%" }}
                transition={{ type: "spring", damping: 28, stiffness: 220 }}
                className="fixed top-0 bottom-0 left-0 w-72 bg-[#070b14] border-r border-white/[0.1] z-50 flex flex-col h-full md:hidden shadow-2xl"
              >
                {renderStandaloneSidebar(true)}
              </motion.div>
            </>
          )}
        </AnimatePresence>

        {/* Main Content Area */}
        <div className="flex-1 flex flex-col h-full min-w-0 relative bg-transparent z-10">
          {/* Header */}
          <div className="h-14 border-b border-white/[0.06] flex items-center justify-between px-4 sm:px-6 bg-[#060911]/80 backdrop-blur-xl shrink-0">
            <div className="flex items-center gap-3">
              {/* Mobile hamburger */}
              <button
                type="button"
                onClick={() => setIsMobileSidebarOpen(true)}
                className="p-1.5 rounded-lg border border-white/[0.1] hover:bg-white/[0.05] text-muted-foreground hover:text-foreground md:hidden transition-all"
              >
                <Menu className="w-5 h-5" />
              </button>

              <div className="flex items-center gap-2.5">
                <TarotAISeal className="w-6 h-6" />
                <span className="font-heading font-bold text-xs uppercase tracking-[0.14em] text-foreground">
                  Tarot AI
                </span>
                <span className="text-[9px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-400/25 text-emerald-300/90 flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                  Wiki + Grafos
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {/* Clean Wiki Category Scope Selector */}
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="hidden lg:block h-8 px-3 rounded-lg bg-white/[0.03] hover:bg-white/[0.06] border border-white/[0.08] focus:border-[#d4a853]/40 text-[11px] font-medium text-foreground/85 outline-none cursor-pointer whitespace-nowrap"
                title="Limitar la búsqueda a una categoría de la wiki"
              >
                <option value="all" className="bg-[#080c16]">Toda la Wiki</option>
                {(mergedCategories || [])
                  .filter((c) => !c.parentId && !c.parentSlug)
                  .map((c) => (
                    <option key={c.id || c.slug} value={c.name} className="bg-[#080c16]">
                      {c.name}
                    </option>
                  ))}
              </select>

              <button
                type="button"
                onClick={() => navigate("/dragopedia")}
                className="px-3 py-1.5 rounded-lg text-[10px] font-heading font-semibold uppercase tracking-[0.14em] bg-white/[0.03] border border-white/[0.08] hover:border-white/20 hover:bg-white/[0.06] text-muted-foreground hover:text-foreground transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-3 h-3" />
                <span className="hidden sm:inline">Dracopedia</span>
              </button>
            </div>
          </div>

          {/* Chat Messages / Workspace */}
          <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-6 space-y-6 min-h-0 relative scrollbar-thin">
            {/* If only welcome message, show AAA Sanctuary Landing */}
            {history.length <= 1 ? (
              <div className="max-w-3xl mx-auto h-full flex flex-col items-center justify-center py-8">
                <motion.div
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
                  className="flex flex-col items-center text-center space-y-5 px-4 w-full"
                >
                  {/* Sacred Astrolabe Seal */}
                  <div className="relative flex items-center justify-center">
                    <div className="absolute w-28 h-28 rounded-full border border-[#d4a853]/18 border-dashed animate-spin [animation-duration:45s]" />
                    <div className="w-20 h-20 rounded-full border border-[#d4a853]/40 flex items-center justify-center bg-[#090e1a] shadow-[0_0_50px_rgba(212,168,83,0.18)]">
                      <TarotAISeal className="w-14 h-14" />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-center gap-3 text-[10px] font-heading font-semibold uppercase tracking-[0.28em] text-[#d4a853]/90">
                      <span className="w-6 h-[1px] bg-[#d4a853]/60" />
                      <span>Gran Biblioteca de Kaliria</span>
                      <span className="w-6 h-[1px] bg-[#d4a853]/60" />
                    </div>
                    <h1 className="font-heading font-extrabold text-3xl sm:text-4xl text-foreground tracking-[0.06em]">
                      Tarot AI
                    </h1>
                    <p className="text-xs sm:text-sm text-muted-foreground/80 max-w-md mx-auto leading-relaxed font-light">
                      Agente multi-proceso conectado exclusivamente a los archivos de Dragopedia.
                    </p>
                  </div>

                  {/* AAA 2x2 Agent Multi-Process Mission Monoliths */}
                  <div className="pt-3 grid grid-cols-1 sm:grid-cols-2 gap-3 w-full max-w-2xl">
                    {[
                      {
                        tag: "GRAFO DE MAGIAS",
                        prompt: "Explícame el Grafo de Magias Primordiales, la Magia Áurea y la Magia Qliphática",
                      },
                      {
                        tag: "GRAFO DEL COSMOS",
                        prompt: "¿Cuáles son las estrellas alfa más conectadas del Grafo del Cosmos?",
                      },
                      {
                        tag: "RED DE RELACIONES",
                        prompt: "Analiza las relaciones y conexiones de Auros Díaz en la wiki y genealogía",
                      },
                      {
                        tag: "AUDITORÍA DE WIKI",
                        prompt: "Audita el estado de toda la wiki: tomos sin resumen, sin portada y huérfanos",
                      },
                    ].map((item) => (
                      <button
                        key={item.prompt}
                        type="button"
                        onClick={() => setMessage(item.prompt)}
                        className="aaa-card-glint group text-left p-4 rounded-xl bg-gradient-to-b from-[#0b101c] to-[#070a12] border border-white/[0.08] hover:border-[#d4a853]/45 transition-all cursor-pointer ring-1 ring-inset ring-white/[0.03] hover:-translate-y-0.5 shadow-lg"
                      >
                        <span className="block text-[9px] font-mono uppercase tracking-[0.2em] text-[#d4a853]/85 mb-1.5">
                          {item.tag}
                        </span>
                        <span className="block text-xs text-foreground/85 group-hover:text-foreground leading-relaxed font-light">
                          {item.prompt}
                        </span>
                      </button>
                    ))}
                  </div>
                </motion.div>
              </div>
            ) : (
              <div className="max-w-3xl mx-auto space-y-6">
                {history.map((msg, idx) => {
                  const isModel = msg.role === "model";
                  return (
                    <motion.div
                      key={idx}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                      className={`flex flex-col ${isModel ? "items-start" : "items-end"} w-full`}
                    >
                      {/* Role label & edit button */}
                      <div className="flex items-center gap-2 mb-1.5 px-0.5">
                        <span className={`text-[10px] uppercase tracking-[0.16em] font-mono ${isModel ? "text-[#e5c174]/80" : "text-muted-foreground/75"}`}>
                          {isModel ? "Tarot AI" : "Tú"}
                        </span>
                        {!isModel && editingIdx !== idx && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingIdx(idx);
                              setEditingText(msg.text);
                            }}
                            className="text-muted-foreground hover:text-[#e5c174] transition-colors p-0.5 rounded cursor-pointer"
                            title="Editar consulta"
                          >
                            <Edit2 className="w-2.5 h-2.5" />
                          </button>
                        )}
                      </div>

                      {/* Compact Collapsible Agent Steps Pill (like ChatGPT "Thought for Xs") */}
                      {isModel && msg.agentSteps && msg.agentSteps.length > 0 && (
                        <div className="mb-3 w-full">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedStepsMap((prev) => ({ ...prev, [idx]: !prev[idx] }))
                            }
                            className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/[0.03] hover:bg-white/[0.06] border border-white/[0.08] text-[10.5px] text-muted-foreground hover:text-foreground transition-all cursor-pointer"
                          >
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                            <span>{msg.agentSteps.length} procesos completados</span>
                            <span className="text-white/25">·</span>
                            <span className="text-[10px] text-muted-foreground/75">
                              {expandedStepsMap[idx] ? "Ocultar" : "Ver detalle"}
                            </span>
                          </button>

                          {expandedStepsMap[idx] && (
                            <div className="mt-2 px-3.5 py-2.5 rounded-xl bg-[#070b14]/90 border border-white/[0.07] space-y-1.5">
                              {msg.agentSteps.map((st, sIdx) => (
                                <div
                                  key={st.id || sIdx}
                                  className="flex items-start justify-between gap-3 py-1 text-[11px] border-b border-white/[0.04] last:border-b-0"
                                >
                                  <div className="flex items-start gap-2 min-w-0">
                                    <span
                                      className={`mt-1.5 w-1.5 h-1.5 rounded-full shrink-0 ${
                                        st.status === "warning" ? "bg-[#d4a853]" : "bg-emerald-400"
                                      }`}
                                    />
                                    <div className="min-w-0">
                                      <span className="font-medium text-foreground/90">{st.title}</span>
                                      <p className="text-[10.5px] text-muted-foreground/75 leading-snug mt-0.5">
                                        {st.summary}
                                      </p>
                                    </div>
                                  </div>
                                  <span className="shrink-0 font-mono text-[9.5px] text-muted-foreground/60">
                                    {st.metrics ? `${st.metrics} · ` : ""}{st.durationMs}ms
                                  </span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}

                      {/* Content Bubble */}
                      {!isModel && editingIdx === idx ? (
                        <div className="w-full bg-[#0a0f1c] border border-[#d4a853]/35 rounded-2xl p-3.5 space-y-2 text-left shadow-xl">
                          <textarea
                            value={editingText}
                            onChange={(e) => setEditingText(e.target.value)}
                            className="w-full text-xs bg-[#05080f] border border-white/[0.1] focus:border-[#d4a853]/50 rounded-xl p-3 outline-none text-foreground resize-none min-h-[80px]"
                            rows={3}
                            disabled={isLoading}
                          />
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setEditingIdx(null)}
                              className="px-3 py-1.5 rounded-lg border border-white/[0.1] text-[10px] font-heading uppercase tracking-wider text-muted-foreground hover:text-foreground hover:bg-white/[0.05] transition-colors cursor-pointer"
                            >
                              Cancelar
                            </button>
                            <button
                              type="button"
                              onClick={() => handleEditSubmit(idx)}
                              disabled={!editingText.trim() || isLoading}
                              className="px-3 py-1.5 rounded-lg bg-primary text-primary-foreground font-heading uppercase tracking-wider font-bold text-[10px] hover:bg-primary/90 transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                            >
                              Reenviar
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div
                          className={`transition-all ${
                            isModel
                              ? "w-full text-[13.5px] leading-7 text-foreground/95 select-text markdown-body"
                              : "rounded-2xl px-4 py-2.5 text-[13px] leading-relaxed bg-white/[0.06] border border-white/[0.09] text-foreground select-text text-left ml-auto max-w-[80%]"
                          }`}
                        >
                          {isModel ? (
                            <div 
                              className="space-y-2.5 prose prose-invert prose-xs max-w-none [&>p]:leading-relaxed [&>p]:mb-2 [&_a]:text-primary [&_a]:underline [&_a]:font-medium"
                              dangerouslySetInnerHTML={{ __html: renderTarotContent(msg.text || "") }} 
                            />
                          ) : (
                            <div className="space-y-1.5">
                              <p className="whitespace-pre-wrap">{msg.text}</p>
                              {msg.attachedFileName && (
                                <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-primary/20 text-[9.5px] font-mono text-primary border border-primary/20 max-w-full">
                                  <FileText className="w-3 h-3 shrink-0" />
                                  <span className="truncate">{msg.attachedFileName}</span>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      )}

                      {/* Action Suggestion Card */}
                      {isModel && msg.suggestedAction && (
                        <motion.button
                          whileHover={{ scale: 1.01 }}
                          whileTap={{ scale: 0.99 }}
                          onClick={() => handleActionClick(msg.suggestedAction)}
                          className="mt-2 text-left p-3.5 w-full rounded-2xl bg-[#101216] border border-primary/20 shadow-sm flex items-start gap-3 transition-all cursor-pointer group"
                        >
                          {msg.suggestedAction.type === "view_graph" ? (
                            <div className="p-2.5 rounded-xl bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 group-hover:bg-cyan-500/30 transition-colors shrink-0">
                              <Orbit className="w-4 h-4 text-cyan-400" />
                            </div>
                          ) : msg.suggestedAction.type === "create_article" ? (
                            <div className="p-2.5 rounded-xl bg-primary/20 text-primary border border-primary/30 group-hover:bg-primary/30 transition-colors shrink-0">
                              <FilePlus className="w-4 h-4" />
                            </div>
                          ) : (
                            <div className="p-2.5 rounded-xl bg-secondary/50 text-foreground/80 border border-border shrink-0">
                              <BookOpen className="w-4 h-4" />
                            </div>
                          )}
                          <div className="flex-1 min-w-0">
                            <p className="text-[10px] font-bold text-primary uppercase tracking-wide">
                              {msg.suggestedAction.type === "view_graph" ? "Exploración en el Grafo" : "Acción recomendada"}
                            </p>
                            <h4 className="text-xs font-semibold text-foreground mt-0.5 truncate group-hover:text-primary transition-colors">
                              {msg.suggestedAction.title || "Ver elemento"}
                            </h4>
                            {msg.suggestedAction.payload?.star && (
                              <p className="text-[10px] text-cyan-300 mt-0.5 truncate">
                                Astro estelar: {msg.suggestedAction.payload.star}
                              </p>
                            )}
                            {msg.suggestedAction.payload?.pillar && (
                              <p className="text-[10px] text-purple-300 mt-0.5 truncate">
                                Polo Primordial: {msg.suggestedAction.payload.pillar}
                              </p>
                            )}
                            {msg.suggestedAction.payload?.title && !msg.suggestedAction.payload?.star && !msg.suggestedAction.payload?.pillar && (
                              <p className="text-[10px] text-muted-foreground mt-0.5 truncate">
                                Título: {msg.suggestedAction.payload.title} • {msg.suggestedAction.payload.category || "General"}
                              </p>
                            )}
                          </div>
                        </motion.button>
                      )}

                      {/* Execution Result Log Box */}
                      {isModel && msg.executionResult && (
                        <div className="mt-2 text-left p-4 w-full rounded-2xl bg-primary/5 border border-primary/25 shadow-sm space-y-2 transition-all">
                          <div className="flex items-center gap-1.5 text-primary">
                            <TarotLogo className="w-3.5 h-3.5 animate-pulse" />
                            <p className="text-[10px] font-bold uppercase tracking-wider">Modificación de Archivo Completada</p>
                          </div>
                          <div className="text-[11px] text-foreground/90 space-y-1">
                            <div 
                              className="prose prose-invert prose-xs leading-relaxed max-w-none text-muted-foreground [&_strong]:text-foreground [&_a]:text-primary" 
                              dangerouslySetInnerHTML={{ __html: renderTarotContent(msg.executionResult.details || "") }} 
                            />
                          </div>
                          {msg.executionResult.modifiedSlugs && msg.executionResult.modifiedSlugs.length > 0 && (
                            <div className="pt-2 border-t border-primary/15">
                              <p className="text-[9px] uppercase tracking-wider text-muted-foreground mb-1.5 font-bold">Tomos Modificados:</p>
                              <div className="flex flex-wrap gap-1.5">
                                {msg.executionResult.modifiedSlugs.map((slug) => (
                                  <button
                                    key={slug}
                                    onClick={() => {
                                      navigate(`/articulo/${slug}`);
                                    }}
                                    className="px-2.5 py-1 rounded-lg text-[10px] bg-[#101216] hover:bg-secondary border border-border hover:border-primary/40 text-primary transition-all cursor-pointer font-medium"
                                  >
                                    {slug}
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                      {/* Interactive Bestiary & Map Cards */}
                      {isModel && renderRichContextCards(msg, false)}

                      {/* Clean Inline Wiki Sources */}
                      {isModel && msg.sources && msg.sources.length > 0 && (
                        <div className="mt-4 pt-3 border-t border-white/[0.06] w-full flex flex-wrap items-center gap-1.5">
                          <span className="text-[10px] font-mono uppercase tracking-[0.14em] text-muted-foreground/65 mr-1">
                            Fuentes
                          </span>
                          {msg.sources.slice(0, 6).map((src) => (
                            <button
                              key={src.slug}
                              type="button"
                              onClick={() => navigate(`/articulo/${src.slug}`)}
                              className="px-2.5 py-0.5 rounded-full bg-white/[0.03] hover:bg-[#d4a853]/12 border border-white/[0.08] hover:border-[#d4a853]/40 text-[11px] text-muted-foreground hover:text-[#e5c174] transition-all cursor-pointer truncate max-w-[190px]"
                              title={`${src.title}${src.category ? ` · ${src.category}` : ""}`}
                            >
                              {src.title}
                            </button>
                          ))}
                        </div>
                      )}

                      {/* Subtle Message Action Toolbar */}
                      {isModel && idx > 0 && (
                        <div className="mt-2 flex items-center gap-1 opacity-70 hover:opacity-100 transition-opacity">
                          <button
                            type="button"
                            onClick={() => handleCopyMessage(idx, msg.text)}
                            className="px-2 py-1 rounded-md text-[10px] font-mono text-muted-foreground/75 hover:text-foreground hover:bg-white/[0.05] flex items-center gap-1 transition-colors cursor-pointer"
                            title="Copiar respuesta"
                          >
                            {copiedIdx === idx ? (
                              <>
                                <Check className="w-3 h-3 text-emerald-400" />
                                <span className="text-emerald-400">Copiado</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3" />
                                <span>Copiar</span>
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => handleRegenerateMessage(idx)}
                            disabled={isLoading}
                            className="px-2 py-1 rounded-md text-[10px] font-mono text-muted-foreground/75 hover:text-foreground hover:bg-white/[0.05] flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-40"
                            title="Regenerar con el modo actual"
                          >
                            <RefreshCw className="w-3 h-3" />
                            <span>Regenerar</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleSpeakMessage(idx, msg.text)}
                            className={`px-2 py-1 rounded-md text-[10px] font-mono flex items-center gap-1 transition-colors cursor-pointer ${
                              speakingIdx === idx
                                ? "text-[#e5c174] bg-[#d4a853]/12"
                                : "text-muted-foreground/75 hover:text-foreground hover:bg-white/[0.05]"
                            }`}
                            title={speakingIdx === idx ? "Detener lectura" : "Leer en voz alta"}
                          >
                            {speakingIdx === idx ? <VolumeX className="w-3 h-3" /> : <Volume2 className="w-3 h-3" />}
                            <span>{speakingIdx === idx ? "Detener" : "Escuchar"}</span>
                          </button>
                        </div>
                      )}

                      {/* Follow-up suggestions on latest AI message */}
                      {isModel && idx === history.length - 1 && !isLoading && (
                        <div className="mt-2.5 flex flex-wrap gap-1.5">
                          {(msg.followUps && msg.followUps.length > 0
                            ? msg.followUps
                            : [
                                "Profundiza con más datos de la wiki",
                                "Resume en puntos clave",
                                "¿Qué otros artículos de la wiki se conectan con esto?",
                              ]
                          ).map((followUp) => (
                            <button
                              key={followUp}
                              type="button"
                              onClick={() => setMessage(followUp)}
                              className="px-3 py-1 rounded-full bg-white/[0.03] hover:bg-[#d4a853]/12 border border-white/[0.08] hover:border-[#d4a853]/40 text-[10.5px] text-muted-foreground hover:text-[#e5c174] transition-all cursor-pointer"
                            >
                              {followUp}
                            </button>
                          ))}
                        </div>
                      )}
                    </motion.div>
                  );
                })}
              </div>
            )}

            {/* Live Multi-Process Agent Execution Indicator */}
            {isLoading && (
              <div className="max-w-3xl mx-auto flex flex-col items-start animate-fadeIn">
                <span className="text-[9px] uppercase tracking-[0.18em] text-[#e5c174]/85 mb-1.5 px-1 font-mono">
                  Agente Tarot AI · Ejecutando procesos
                </span>
                <div className="bg-[#0a0f1c]/90 border border-[#d4a853]/30 rounded-2xl p-4 w-full shadow-xl space-y-2.5">
                  {[
                    { step: 1, label: "Planificando flujo y herramientas del agente", tool: "plan_workflow" },
                    { step: 2, label: "Escaneando árbol taxonómico de la wiki", tool: "scan_taxonomy" },
                    { step: 3, label: "Recuperación multi-salto en manuscritos", tool: "multi_hop_wiki_search" },
                    { step: 4, label: "Ejecutando proceso especializado de análisis", tool: "cross_reference" },
                    { step: 5, label: "Sintetizando respuesta verificada Solo Wiki", tool: "synthesize_wiki_only" },
                  ].map((s) => {
                    const done = liveAgentStage > s.step;
                    const active = liveAgentStage === s.step;
                    return (
                      <div key={s.step} className="flex items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2.5">
                          {done ? (
                            <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                          ) : active ? (
                            <Loader2 className="w-3.5 h-3.5 text-[#e5c174] animate-spin shrink-0" />
                          ) : (
                            <span className="w-2 h-2 rounded-full bg-white/15 ml-1 mr-0.5 shrink-0" />
                          )}
                          <span className={done ? "text-foreground/85" : active ? "text-[#e5c174] font-medium" : "text-muted-foreground/45"}>
                            {s.label}
                          </span>
                        </div>
                        <code className="text-[9px] font-mono text-muted-foreground/55">{s.tool}</code>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
            
            <div ref={messagesEndRef} />
          </div>

          {/* Sticky Bottom Form & File Preview Container */}
          <div className="p-4 bg-gradient-to-t from-[#05080f] via-[#05080f]/95 to-transparent shrink-0">
            <div className="max-w-3xl mx-auto w-full space-y-3">
              {/* Attached File Preview Chip */}
              {attachedFile && (
                <div className="p-2.5 rounded-2xl bg-primary/5 border border-primary/20 flex items-center justify-between text-[11px] text-muted-foreground animate-fadeIn gap-3">
                  <div className="flex items-center gap-2 min-w-0">
                    {attachedFile.dataUrl ? (
                      <img 
                        src={attachedFile.dataUrl} 
                        alt="Vista previa" 
                        className="w-9 h-9 rounded-xl object-cover border border-primary/30 shrink-0"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <FileText className="w-4 h-4 text-primary shrink-0" />
                    )}
                    <div className="flex flex-col min-w-0">
                      <span className="truncate font-medium text-foreground text-xs">{attachedFile.name}</span>
                      <span className="text-[9px] text-muted-foreground font-mono">({(attachedFile.size / 1024).toFixed(1)} KB)</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAttachedFile(null)}
                    className="p-1 rounded-full hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors cursor-pointer shrink-0"
                    title="Eliminar adjunto"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* Pending Edit Action Card (Admin Password Gate: OKI) */}
              {pendingConfirmation && (
                <div className="p-4 rounded-2xl bg-[#0a0f1c]/95 border border-[#d4a853]/45 shadow-2xl flex flex-col gap-3 ring-1 ring-inset ring-white/[0.04]">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 font-heading font-bold text-xs uppercase tracking-[0.14em] text-[#e5c174]">
                      <span className="w-2 h-2 rounded-full bg-[#d4a853] animate-pulse" />
                      <span>
                        {pendingConfirmation.isBatch
                          ? "Modificación masiva en lote"
                          : pendingConfirmation.isNew
                          ? "Nuevo artículo preparado"
                          : pendingConfirmation.isDelete
                          ? "Confirmar eliminación"
                          : "Edición lista para aplicar"}
                      </span>
                    </div>
                    <span className="text-[10px] font-mono px-2.5 py-0.5 rounded-md bg-[#d4a853]/12 text-[#e5c174] border border-[#d4a853]/30 max-w-[220px] truncate">
                      {pendingConfirmation.isBatch
                        ? (pendingConfirmation.category ? `Cat: ${pendingConfirmation.category}` : pendingConfirmation.targetSlugs?.length ? `${pendingConfirmation.targetSlugs.length} tomos` : "Múltiples tomos")
                        : (pendingConfirmation.title || pendingConfirmation.slug)}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    {pendingConfirmation.instructions || pendingConfirmation.changeInstructions || pendingConfirmation.summary || pendingConfirmation.title || "Aplicar cambios directamente sobre la wiki Dragopedia."}
                  </p>

                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1">
                    <input
                      type="password"
                      value={adminPasswordInput}
                      onChange={(e) => {
                        setAdminPasswordInput(e.target.value);
                        if (adminPasswordError) setAdminPasswordError("");
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          handleConfirmPendingEdit(pendingConfirmation);
                        }
                      }}
                      placeholder="Contraseña de admin..."
                      disabled={isLoading}
                      className="h-9 px-3 rounded-xl bg-[#05080f] border border-white/[0.12] focus:border-[#d4a853]/60 text-xs text-foreground placeholder:text-muted-foreground/50 outline-none sm:w-48"
                    />
                    <button
                      type="button"
                      disabled={isLoading || !adminPasswordInput.trim()}
                      onClick={() => handleConfirmPendingEdit(pendingConfirmation)}
                      className="aaa-shimmer-btn flex-1 h-9 px-4 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground text-[11px] font-heading font-bold uppercase tracking-[0.12em] shadow-md transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>
                        {pendingConfirmation.isBatch
                          ? "Autorizar lote"
                          : pendingConfirmation.isDelete
                          ? "Autorizar borrado"
                          : pendingConfirmation.isNew
                          ? "Autorizar y crear"
                          : "Autorizar y guardar"}
                      </span>
                    </button>
                    <button
                      type="button"
                      disabled={isLoading}
                      onClick={handleCancelPendingEdit}
                      className="h-9 px-3.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] text-muted-foreground hover:text-foreground text-[11px] font-heading uppercase tracking-wider border border-white/[0.1] transition-all cursor-pointer"
                    >
                      Descartar
                    </button>
                  </div>

                  {adminPasswordError && (
                    <p className="text-[11px] text-red-400 font-medium">{adminPasswordError}</p>
                  )}
                </div>
              )}

              {/* Power Composer Card (ChatGPT / Gemini Style · Solo Wiki) */}
              <form
                onSubmit={handleSend}
                className="bg-[#090e1a]/95 backdrop-blur-xl border border-white/[0.12] focus-within:border-[#d4a853]/50 rounded-2xl p-2.5 space-y-2 relative transition-all shadow-[0_20px_50px_-15px_rgba(0,0,0,0.85)] ring-1 ring-inset ring-white/[0.04]"
              >
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleFileChange}
                  accept="image/*,.pdf,.doc,.docx,.txt,.md,.json,.js,.ts,.html,.css,.xml,.yaml,.yml"
                  className="hidden"
                />

                {/* Multiline Auto-Growing Textarea (Enter sends, Shift+Enter newline) */}
                <textarea
                  ref={textareaRef}
                  rows={1}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      if ((message.trim() || attachedFile) && !isLoading) {
                        handleSend();
                      }
                    }
                  }}
                  placeholder={
                    pendingConfirmation
                      ? "Escribe 'confirmar' (o 'cancelar')..."
                      : categoryFilter !== "all"
                      ? `Pregunta sobre «${categoryFilter}»...`
                      : "Pregunta sobre la wiki Dragopedia..."
                  }
                  className="w-full text-xs sm:text-[13px] bg-transparent border-0 outline-none text-foreground placeholder:text-muted-foreground/50 px-2 pt-1 pb-0.5 resize-none max-h-[180px] leading-relaxed"
                  disabled={isLoading}
                />

                {/* Bottom Utility Bar: Modes + Attach + Voice + Send/Stop */}
                <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-white/[0.06]">
                  {/* Left: Mode Selector Pills */}
                  <div className="flex items-center gap-1 flex-wrap">
                    {RESPONSE_MODES.map((m) => {
                      const active = responseMode === m.id;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setResponseMode(m.id)}
                          title={m.desc}
                          className={`px-2.5 py-1 rounded-lg text-[10px] font-heading font-semibold uppercase tracking-[0.12em] transition-all cursor-pointer ${
                            active
                              ? "bg-[#d4a853]/18 text-[#e5c174] border border-[#d4a853]/45"
                              : "text-muted-foreground/75 hover:text-foreground hover:bg-white/[0.04] border border-transparent"
                          }`}
                        >
                          {m.label}
                        </button>
                      );
                    })}
                  </div>

                  {/* Right: Attach + Mic + Send/Stop */}
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="p-2 rounded-xl border border-white/[0.08] hover:border-[#d4a853]/40 hover:bg-white/[0.04] text-muted-foreground hover:text-[#e5c174] transition-all cursor-pointer"
                      title="Adjuntar archivo (Imagen, PDF, Word, Texto...)"
                      disabled={isLoading}
                    >
                      <Paperclip className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={handleToggleVoiceInput}
                      className={`p-2 rounded-xl border transition-all cursor-pointer ${
                        isRecordingVoice
                          ? "bg-red-500/20 border-red-400/60 text-red-300 animate-pulse"
                          : "border-white/[0.08] hover:border-[#d4a853]/40 hover:bg-white/[0.04] text-muted-foreground hover:text-[#e5c174]"
                      }`}
                      title={isRecordingVoice ? "Detener dictado" : "Dictar consulta por voz"}
                      disabled={isLoading}
                    >
                      {isRecordingVoice ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                    </button>

                    {isLoading ? (
                      <button
                        type="button"
                        onClick={handleStopGeneration}
                        className="px-3 py-2 rounded-xl bg-red-500/20 hover:bg-red-500/30 border border-red-400/50 text-red-200 text-[10px] font-heading font-bold uppercase tracking-wider flex items-center gap-1.5 transition-all cursor-pointer"
                        title="Detener generación"
                      >
                        <Square className="w-3 h-3 fill-current" />
                        <span>Detener</span>
                      </button>
                    ) : (
                      <button
                        type="submit"
                        disabled={!message.trim() && !attachedFile}
                        className="aaa-shimmer-btn p-2 px-3.5 rounded-xl bg-primary hover:bg-primary/95 text-primary-foreground disabled:opacity-35 disabled:cursor-not-allowed transition-all flex items-center justify-center cursor-pointer shadow-lg shadow-primary/20"
                        title="Enviar consulta (Enter)"
                      >
                        <Send className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </form>

              {/* Disclaimer */}
              <p className="text-[10px] text-center text-muted-foreground/45">
                Fuente exclusiva: Dragopedia.
              </p>
            </div>
          </div>
        </div>

        {renderInlineGraphModal()}
      </div>
    );
  }

  return (
    <>
      <div id="tarot-chatbot-widget" className="fixed bottom-5 right-5 z-50 flex flex-col items-end">
        
        {/* Drawer Container */}
        <AnimatePresence>
          {isOpen && (
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 24 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 24 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              className={`relative rounded-2xl bg-[#070b14]/95 border border-white/[0.12] ring-1 ring-inset ring-white/[0.04] shadow-[0_24px_65px_-15px_rgba(0,0,0,0.85)] overflow-hidden flex flex-col backdrop-blur-2xl transition-all duration-300 ${
                isFullscreen 
                  ? "fixed inset-4 md:inset-10 w-auto h-auto max-w-none max-h-none mb-0 z-[60]" 
                  : "w-96 max-w-[calc(100vw-2.5rem)] h-[560px] max-h-[80vh] mb-4"
              }`}
            >
              <div className="pointer-events-none absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-[#d4a853]/65 to-transparent z-30" />
              {renderInnerContent()}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Launcher Button */}
        <motion.button
          id="tarot-launcher-button"
          whileHover={{ scale: 1.07 }}
          whileTap={{ scale: 0.94 }}
          onClick={() => setIsOpen(!isOpen)}
          className={`w-14 h-14 rounded-full flex items-center justify-center border transition-all duration-300 shadow-2xl cursor-pointer backdrop-blur-xl ${
            isOpen
              ? "bg-[#0a0f1c] text-foreground border-white/[0.15]"
              : "bg-[#080d18]/90 hover:bg-[#0c1322] text-[#e5c174] border-[#d4a853]/45 hover:border-[#d4a853]/80 shadow-[0_0_30px_rgba(212,168,83,0.22)]"
          }`}
          title="Consultar al Gran Bibliotecario Tarot"
        >
          {isOpen ? (
            <X className="w-6 h-6 text-muted-foreground" />
          ) : (
            <div className="relative flex items-center justify-center w-11 h-11">
              <TarotAISeal className="w-10 h-10 animate-spin-slow hover:rotate-12 transition-transform duration-500" />
            </div>
          )}
        </motion.button>
      </div>

      {renderInlineGraphModal()}
    </>
  );
}

export function TarotChatbot(props: { standalone?: boolean }) {
  return (
    <ErrorBoundary
      fallbackTitle="Tarot AI ha sufrido una interrupción"
      onReset={() => {
        try {
          localStorage.removeItem("tarot_chats_history");
          localStorage.removeItem("tarot_active_thread_id");
        } catch (e) {
          console.warn(e);
        }
      }}
    >
      <TarotChatbotInner {...props} />
    </ErrorBoundary>
  );
}