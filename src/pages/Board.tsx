import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { 
  DndContext, 
  DragOverlay, 
  closestCorners, 
  KeyboardSensor, 
  PointerSensor, 
  useSensor, 
  useSensors,
  type DragStartEvent,
  type DragOverEvent,
  type DragEndEvent
} from "@dnd-kit/core";
import { 
  arrayMove, 
  SortableContext, 
  sortableKeyboardCoordinates, 
  horizontalListSortingStrategy 
} from "@dnd-kit/sortable";
import { subscribeToLists, createList, updateListOrder } from "../services/listService";
import { subscribeToCards, createCard, updateCard } from "../services/cardService";
import { subscribeToBoard, getMembersProfile, updateBoardBackground, saveBoardSearch, deleteBoardSearch } from "../services/boardService";
import { logActivity } from "../services/activityService";
import { subscribeToPresence, isUserOnline } from "../services/presenceService";
import { useAuth } from "../contexts/AuthContext";
import { useTheme } from "../contexts/ThemeContext";
import { ListContainer } from "../components/ListContainer";
import { CardItem } from "../components/CardItem";
import { CardModal } from "../components/CardModal";
import { InviteModal } from "../components/InviteModal";
import { SettingsModal } from "../components/SettingsModal";
import { AutomationModal } from "../components/AutomationModal";
import { CommandCenter } from "../components/CommandCenter";
import { TableView } from "../components/TableView";
import { CalendarView } from "../components/CalendarView";
import type { List, Card, Board } from "../types";
import { COLORS, GRADIENTS } from "../constants/design";

export const BoardPage = () => {
  const { id: boardId } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { theme, scribeMode } = useTheme();

  const [board, setBoard] = useState<Board | null>(null);
  const [lists, setLists] = useState<List[]>([]);
  const [cards, setCards] = useState<Card[]>([]);
  const [members, setMembers] = useState<any[]>([]);
  const [presenceMap, setPresenceMap] = useState<Record<string, any>>({});
  const [isAddingList, setIsAddingList] = useState(false);
  const [newListTitle, setNewListTitle] = useState("");
  const [activeCard, setActiveCard] = useState<Card | null>(null);
  const [isInviting, setIsInviting] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showAutomationModal, setShowAutomationModal] = useState(false);
  const [showCommandCenter, setShowCommandCenter] = useState(false);
  const [commandCenterTab, setCommandCenterTab] = useState<"activities" | "notifications">("activities");
  const [showBgMenu, setShowBgMenu] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterLabel, setFilterLabel] = useState<string | null>(null);
  const [filterMember, setFilterMember] = useState<string | null>(null);
  const [filterDateStatus, setFilterDateStatus] = useState<"overdue" | "today" | null>(null);
  const [filterTag, setFilterTag] = useState<string | null>(null);
  const [filterTagSearch, setFilterTagSearch] = useState("");
  const [showFilterTagDropdown, setShowFilterTagDropdown] = useState(false);
  const [isSavingSearch, setIsSavingSearch] = useState(false);
  const [newSearchName, setNewSearchName] = useState("");
  const [showFilterMenu, setShowFilterMenu] = useState(false);
  const [viewMode, setViewMode] = useState<'kanban' | 'table' | 'calendar'>('kanban');
  const [showMobileMenu, setShowMobileMenu] = useState(false);

  useEffect(() => {
    if (!boardId) return;

    const unsubscribeBoard = subscribeToBoard(boardId, (fetchedBoard) => {
      setBoard(fetchedBoard);
    });

    const unsubscribeLists = subscribeToLists(boardId, (fetchedLists) => {
      setLists(fetchedLists);
    });

    const unsubscribeCards = subscribeToCards(boardId, (fetchedCards) => {
      setCards(fetchedCards);
    });

    return () => {
      unsubscribeBoard();
      unsubscribeLists();
      unsubscribeCards();
    };
  }, [boardId]);

  useEffect(() => {
    if (board?.members && board.members.length > 0) {
      getMembersProfile(board.members).then(profiles => {
        setMembers(profiles);
      });
      
      const unsubscribePresence = subscribeToPresence(board.members, (profiles) => {
        setPresenceMap(profiles);
      });
      
      return () => unsubscribePresence();
    }
  }, [board?.members]);

  const handleAddList = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newListTitle.trim() || !boardId) return;
    
    try {
      const order = lists.length;
      await createList(boardId, newListTitle, order);
      
      if (user) {
        await logActivity({
          boardId,
          userId: user.uid,
          userName: user.displayName || "Usuário",
          type: "list_created",
          details: { listTitle: newListTitle }
        });
      }

      setNewListTitle("");
      setIsAddingList(false);
    } catch (error) {
      console.error("Error creating list:", error);
    }
  };
  const [activeDragList, setActiveDragList] = useState<List | null>(null);
  const [activeDragCard, setActiveDragCard] = useState<Card | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 5,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const onDragStart = (event: DragStartEvent) => {
    const { active } = event;
    const { type } = active.data.current || {};

    if (type === "list") {
      const list = lists.find((l) => l.id === active.id);
      if (list) setActiveDragList(list);
    } else if (type === "card") {
      const card = cards.find((c) => c.id === active.id);
      if (card) setActiveDragCard(card);
    }
  };

  const handleSaveSearch = async () => {
    if (!newSearchName.trim() || !boardId) return;
    const newSearch = {
      id: Math.random().toString(36).substr(2, 9),
      name: newSearchName,
      searchTerm,
      filterLabel,
      filterTag,
      filterMember,
      filterDateStatus
    };
    try {
      await saveBoardSearch(boardId, newSearch);
      setNewSearchName("");
      setIsSavingSearch(false);
    } catch (e) {
      console.error("Erro ao salvar busca:", e);
    }
  };

  const applySavedSearch = (search: any) => {
    setSearchTerm(search.searchTerm || "");
    setFilterLabel(search.filterLabel);
    setFilterTag(search.filterTag);
    setFilterMember(search.filterMember);
    setFilterDateStatus(search.filterDateStatus);
  };

  const handleDeleteSearch = async (searchId: string) => {
    if (!boardId || !board?.savedSearches) return;
    try {
      await deleteBoardSearch(boardId, searchId, board.savedSearches);
    } catch (e) {
      console.error("Erro ao excluir busca:", e);
    }
  };

  const onDragOver = (event: DragOverEvent) => {
    const { active, over } = event;
    if (!over) return;

    const activeId = active.id;
    const overId = over.id;

    if (activeId === overId) return;

    const isActiveACard = active.data.current?.type === "card";
    const isOverACard = over.data.current?.type === "card";

    if (!isActiveACard) return;

    // 1. Dropping a Card over another Card
    if (isActiveACard && isOverACard) {
      setCards((prevCards) => {
        const activeIndex = prevCards.findIndex((c) => c.id === activeId);
        const overIndex = prevCards.findIndex((c) => c.id === overId);

        if (prevCards[activeIndex].listId !== prevCards[overIndex].listId) {
          prevCards[activeIndex].listId = prevCards[overIndex].listId;
          return arrayMove(prevCards, activeIndex, overIndex - 1);
        }

        return arrayMove(prevCards, activeIndex, overIndex);
      });
    }

    // 2. Dropping a Card over a List
    const isOverAList = over.data.current?.type === "list";

    if (isActiveACard && isOverAList) {
      setCards((prevCards) => {
        const activeIndex = prevCards.findIndex((c) => c.id === activeId);
        prevCards[activeIndex].listId = overId as string;
        return arrayMove(prevCards, activeIndex, activeIndex); // Triggers re-render
      });
    }
  };

  const onDragEnd = async (event: DragEndEvent) => {
    setActiveDragList(null);
    setActiveDragCard(null);

    const { active, over } = event;
    if (!over) return;

    const activeId = active.id;
    const overId = over.id;

    if (activeId === overId) return;

    const isActiveAList = active.data.current?.type === "list";
    if (isActiveAList) {
      const oldIndex = lists.findIndex((l) => l.id === activeId);
      const newIndex = lists.findIndex((l) => l.id === overId);
      const newLists = arrayMove(lists, oldIndex, newIndex);
      setLists(newLists);

      // Persistir no Firebase
      try {
        await Promise.all(newLists.map((l, i) => updateListOrder(l.id!, i)));
      } catch (e) {
        console.error("Erro ao salvar ordem das listas:", e);
      }
      return;
    }

    // Persistir cartões no Firebase
    const cardId = activeId as string;
    const movedCard = cards.find(c => c.id === cardId);
    if (!movedCard) return;

    const listCards = cards
      .filter(c => c.listId === movedCard.listId)
      .sort((a, b) => a.order - b.order);

    try {
      await Promise.all(listCards.map((c, i) => updateCard(c.id!, { order: i, listId: c.listId })));
    } catch (e) {
      console.error("Erro ao salvar ordem dos cartões:", e);
    }
  };

  const handleAddCard = async (listId: string, title: string) => {
    if (!boardId) {
      alert("Erro: Board não encontrado.");
      return;
    }
    if (!user) {
      alert("Erro: Você precisa estar logado para criar um cartão.");
      return;
    }
    try {
      const listCards = cards.filter(c => c.listId === listId);
      const order = listCards.length;
      await createCard(boardId, listId, title, order, user.uid);

      if (user) {
        await logActivity({
          boardId,
          userId: user.uid,
          userName: user.displayName || "Usuário",
          type: "card_created",
          details: { cardTitle: title }
        });
      }
    } catch (error: any) {
      console.error("Error creating card:", error);
      alert(`Falha ao criar o cartão. Motivo: ${error.message || "Erro desconhecido"}`);
    }
  };


  const currentBg = board?.background || "from-blue-600 to-blue-800";
  const isGradient = currentBg.startsWith("from-");

  // Filter Logic
  const getFilteredCards = (listId?: string) => {
    return cards
      .filter(c => !listId || c.listId === listId)
      .map(card => {
        const matchesText = card.title.toLowerCase().includes(searchTerm.toLowerCase()) || 
                           (card.description?.toLowerCase().includes(searchTerm.toLowerCase()));
        const matchesLabel = !filterLabel || card.colorLabel === filterLabel;
        const matchesTag = !filterTag || card.tagIds?.includes(filterTag);
        const matchesMember = !filterMember || card.title.includes(`@${members.find(m => m.uid === filterMember)?.displayName}`); 
        
        const isCardOverdue = card.dueDate ? card.dueDate < Date.now() : false;
        const isCardToday = card.dueDate ? new Date(card.dueDate).toDateString() === new Date().toDateString() : false;
        
        const matchesDate = !filterDateStatus || 
                           (filterDateStatus === "overdue" && isCardOverdue) ||
                           (filterDateStatus === "today" && isCardToday);
        
        return {
          ...card,
          isFilteredOut: !(matchesText && matchesLabel && matchesTag && matchesMember && matchesDate)
        };
      });
  };

  const currentUserProfile = members.find(m => m.uid === user?.uid);

  return (
    <div 
      className={`min-h-dvh app-container flex flex-col transition-all duration-500 ${
        scribeMode 
          ? 'bg-theme-page text-theme-main' 
          : (theme === 'dark' ? 'bg-theme-page' : (isGradient ? `bg-gradient-to-br ${currentBg}` : ''))
      }`}
      style={!scribeMode && !isGradient && theme !== 'dark' ? { backgroundColor: currentBg } : {}}
    >
      <nav className={`relative z-50 pt-[env(safe-area-inset-top)] ${
        scribeMode 
          ? 'bg-theme-page' 
          : (theme === 'dark' ? 'bg-slate-900/80' : 'bg-black/30')
      } backdrop-blur-md px-4 py-3 flex justify-between items-center text-white shrink-0 border-b border-white/10 shadow-lg`}>
        <div className="flex items-center gap-4">
          <button 
            onClick={() => navigate("/")}
            className="hover:bg-white/20 p-1.5 rounded transition-colors"
            title={scribeMode ? "Voltar ao Centro de Ur" : "Voltar ao Dashboard"}
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" /></svg>
          </button>
          <h1 className="font-bold text-lg hidden lg:block truncate max-w-[150px]">
            {board?.title || (scribeMode ? "Invocando Escriba..." : "Carregando...")}
          </h1>

          {/* View Switcher (Oráculo) */}
          <div className="flex bg-black/20 backdrop-blur-sm p-1 rounded-lg border border-white/10 ml-2">
            <button 
              onClick={() => setViewMode('kanban')}
              className={`p-1.5 rounded transition-all ${viewMode === 'kanban' ? 'bg-white text-blue-600 shadow-md' : 'text-white/60 hover:text-white hover:bg-white/10'}`}
              title="Quadro Kanban"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 17V7m0 10a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2h2a2 2 0 012 2m0 10a2 2 0 002 2h2a2 2 0 002-2M9 7a2 2 0 012-2h2a2 2 0 012 2m0 10V7m0 10a2 2 0 002 2h2a2 2 0 002-2V7a2 2 0 01-2-2h-2a2 2 0 01-2 2" /></svg>
            </button>
            <button 
              onClick={() => setViewMode('table')}
              className={`p-1.5 rounded transition-all ${viewMode === 'table' ? 'bg-white text-blue-600 shadow-md' : 'text-white/60 hover:text-white hover:bg-white/10'}`}
              title="Visão de Tabela"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M3 14h18m-9-4v8m-7 0h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" /></svg>
            </button>
            <button 
              onClick={() => setViewMode('calendar')}
              className={`p-1.5 rounded transition-all ${viewMode === 'calendar' ? 'bg-white text-blue-600 shadow-md' : 'text-white/60 hover:text-white hover:bg-white/10'}`}
              title="Visão de Calendário"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
            </button>
          </div>

          {/* Board Search Bar - Hidden on small mobile */}
          <div className="relative group ml-2 hidden sm:block">
            <input 
              type="text"
              placeholder={scribeMode ? "Buscar selos..." : "Buscar..."}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-32 lg:w-64 bg-white/10 hover:bg-white/20 focus:bg-white text-white focus:text-gray-900 border border-white/20 focus:border-blue-500 rounded-lg pl-9 pr-3 py-1.5 transition-all outline-none text-sm placeholder-white/60 focus:placeholder-gray-400"
            />
            <svg className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-white/60 group-focus-within:text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </div>

          {/* Filter Dropdown */}
          <div className="relative">
            <button 
              onClick={() => setShowFilterMenu(!showFilterMenu)}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${
                filterLabel || searchTerm || filterMember || filterDateStatus || filterTag ? "bg-yellow-400 text-yellow-900 shadow-lg" : "bg-white/10 text-white hover:bg-white/20"
              }`}
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" /></svg>
              <span className="hidden sm:inline">{scribeMode ? "Crivo" : "Filtro"}</span>
              {(filterLabel || searchTerm || filterMember || filterDateStatus || filterTag) && <span className="w-2 h-2 bg-red-600 rounded-full animate-pulse" />}
            </button>

            {showFilterMenu && (
              <div className="absolute left-0 mt-2 w-72 bg-white rounded-xl shadow-2xl border border-gray-100 z-[100] p-4 animate-in fade-in zoom-in-95 duration-200">
                <div className="flex justify-between items-center mb-4">
                  <h4 className="text-gray-800 font-bold text-sm">Filtros Ativos</h4>
                  {(filterLabel || searchTerm || filterMember || filterDateStatus || filterTag) && (
                    <button 
                      onClick={() => { 
                        setFilterLabel(null); 
                        setSearchTerm(""); 
                        setFilterMember(null);
                        setFilterDateStatus(null);
                        setFilterTag(null);
                      }}
                      className="text-[10px] text-blue-600 hover:underline font-bold"
                    >
                      Limpar Tudo
                    </button>
                  )}
                </div>

                <div className="space-y-4">
                  <div>
                    <span className="text-[10px] font-bold text-gray-400 uppercase mb-2 block">Etiquetas</span>
                    <div className="grid grid-cols-4 gap-2">
                      {COLORS.map(c => (
                        <button 
                          key={c.value}
                          onClick={() => setFilterLabel(filterLabel === c.value ? null : c.value)}
                          className={`h-6 rounded border-2 transition-all ${filterLabel === c.value ? 'border-blue-600 scale-110 shadow-md' : 'border-transparent hover:scale-105'}`}
                          style={{ backgroundColor: c.value }}
                          title={c.name}
                        />
                      ))}
                    </div>
                  </div>

                  <div>
                    <span className="text-[10px] font-bold text-gray-400 uppercase mb-2 block">Membros</span>
                    <div className="flex flex-wrap gap-2">
                      {members.map(member => (
                        <button
                          key={member.uid}
                          onClick={() => setFilterMember(filterMember === member.uid ? null : member.uid)}
                          className={`w-8 h-8 rounded-full border-2 transition-all ${filterMember === member.uid ? 'border-blue-600 scale-110 shadow-md' : 'border-transparent opacity-60 hover:opacity-100'}`}
                          title={member.displayName}
                        >
                          {member.photoURL ? (
                            <img src={member.photoURL} alt={member.displayName} className="w-full h-full rounded-full object-cover" />
                          ) : (
                            <div className="w-full h-full rounded-full bg-gray-200 flex items-center justify-center text-[10px] text-gray-600 font-bold uppercase">
                              {member.displayName?.charAt(0)}
                            </div>
                          )}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <span className="text-[10px] font-bold text-gray-400 uppercase mb-2 block">Sinetes (Tags)</span>
                    
                    {/* Selected Filter Tag */}
                    {filterTag && (
                      <div className="flex flex-wrap gap-2 mb-2">
                        {(() => {
                          const tag = board?.tags?.find(t => t.id === filterTag);
                          if (!tag) return null;
                          return (
                            <div 
                              className="flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold text-white shadow-sm"
                              style={{ backgroundColor: tag.color }}
                            >
                              {tag.name}
                              <button onClick={() => setFilterTag(null)} className="hover:bg-black/20 rounded-full p-0.5">
                                <svg className="w-2.5 h-2.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                              </button>
                            </div>
                          );
                        })()}
                      </div>
                    )}

                    {/* Tag Search/Picker for Filter */}
                    <div className="relative">
                      <input
                        type="text"
                        value={filterTagSearch}
                        onChange={(e) => {
                          setFilterTagSearch(e.target.value);
                          setShowFilterTagDropdown(true);
                        }}
                        onFocus={() => setShowFilterTagDropdown(true)}
                        placeholder="Filtrar por sinete..."
                        className="w-full px-3 py-1.5 bg-gray-50 border border-gray-200 rounded-lg text-[10px] focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                      
                      {showFilterTagDropdown && board?.tags && (
                        <>
                          <div className="fixed inset-0 z-[110]" onClick={() => setShowFilterTagDropdown(false)}></div>
                          <div className="absolute top-full left-0 right-0 mt-1 bg-white rounded-lg shadow-xl border border-gray-100 z-[120] max-h-40 overflow-y-auto">
                            {board.tags
                              .filter(tag => 
                                tag.id !== filterTag &&
                                tag.name.toLowerCase().includes(filterTagSearch.toLowerCase())
                              )
                              .map(tag => (
                                <button
                                  key={tag.id}
                                  onClick={() => {
                                    setFilterTag(tag.id);
                                    setFilterTagSearch("");
                                    setShowFilterTagDropdown(false);
                                  }}
                                  className="w-full flex items-center justify-between px-3 py-1.5 hover:bg-gray-50 text-[10px] transition-colors text-left"
                                >
                                  <div className="flex items-center gap-2">
                                    <div className="w-2 h-2 rounded-full" style={{ backgroundColor: tag.color }}></div>
                                    <span>{tag.name}</span>
                                  </div>
                                </button>
                              ))}
                            {board.tags.filter(tag => tag.id !== filterTag && tag.name.toLowerCase().includes(filterTagSearch.toLowerCase())).length === 0 && (
                              <div className="px-3 py-2 text-center text-[10px] text-gray-400 italic">
                                Nenhum sinete encontrado
                              </div>
                            )}
                          </div>
                        </>
                      )}
                    </div>
                  </div>

                  <div>
                    <span className="text-[10px] font-bold text-gray-400 uppercase mb-2 block">Data de Entrega</span>
                    <div className="flex gap-2">
                      <button 
                        onClick={() => setFilterDateStatus(filterDateStatus === "overdue" ? null : "overdue")}
                        className={`text-xs px-3 py-1 rounded-full border transition-all ${filterDateStatus === "overdue" ? 'bg-red-100 border-red-500 text-red-700 font-bold' : 'bg-gray-50 border-gray-200 text-gray-600 hover:bg-gray-100'}`}
                      >
                        Atrasados
                      </button>
                      <button 
                        onClick={() => setFilterDateStatus(filterDateStatus === "today" ? null : "today")}
                        className={`text-xs px-3 py-1 rounded-full border transition-all ${filterDateStatus === "today" ? 'bg-yellow-100 border-yellow-500 text-yellow-700 font-bold' : 'bg-gray-50 border-gray-200 text-gray-600 hover:bg-gray-100'}`}
                      >
                        Vence Hoje
                      </button>
                    </div>
                  </div>

                  <hr className="border-gray-100 dark:border-white/5" />

                  {/* Saved Searches Section */}
                  <div>
                    <div className="flex justify-between items-center mb-2">
                      <span className="text-[10px] font-bold text-gray-400 uppercase">Buscas Salvas</span>
                      {!isSavingSearch ? (
                        <button 
                          onClick={() => setIsSavingSearch(true)}
                          className="text-[10px] text-blue-600 hover:underline font-bold"
                        >
                          Salvar Atual
                        </button>
                      ) : (
                        <div className="flex items-center gap-1">
                          <input 
                            autoFocus
                            value={newSearchName}
                            onChange={e => setNewSearchName(e.target.value)}
                            placeholder="Nome..."
                            className="text-[10px] px-2 py-0.5 border border-gray-200 rounded"
                            onKeyDown={e => e.key === 'Enter' && handleSaveSearch()}
                          />
                          <button onClick={handleSaveSearch} className="text-green-600">
                            <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20"><path d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" /></svg>
                          </button>
                          <button onClick={() => setIsSavingSearch(false)} className="text-red-600">
                            <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" /></svg>
                          </button>
                        </div>
                      )}
                    </div>
                    
                    <div className="space-y-1 max-h-32 overflow-y-auto">
                      {board?.savedSearches?.map(search => (
                        <div key={search.id} className="flex items-center justify-between group/search">
                          <button 
                            onClick={() => applySavedSearch(search)}
                            className="text-[10px] text-gray-600 hover:text-blue-600 hover:bg-gray-50 px-2 py-1 rounded w-full text-left transition-all"
                          >
                            {search.name}
                          </button>
                          <button 
                            onClick={() => handleDeleteSearch(search.id)}
                            className="opacity-0 group-hover/search:opacity-100 text-red-400 hover:text-red-600 p-1"
                          >
                            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                          </button>
                        </div>
                      ))}
                      {(!board?.savedSearches || board.savedSearches.length === 0) && (
                        <p className="text-[9px] text-gray-400 italic text-center py-2">Nenhuma busca salva</p>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
          
          <div className="flex -space-x-2 ml-2 hidden sm:flex">
            {members.map((member, i) => {
              const profileData = presenceMap[member.uid];
              const online = isUserOnline(profileData?.lastSeen, profileData?.isOnline);
              return (
                <div 
                  key={member.uid} 
                  className="relative group cursor-pointer"
                  style={{ zIndex: members.length - i }}
                  onClick={() => navigate(`/profile/${member.uid}`)}
                >
                  {member.photoURL ? (
                    <img 
                      src={member.photoURL} 
                      alt={member.displayName}
                      className={`w-8 h-8 rounded-full border-2 border-white/20 object-cover bg-white transition-transform group-hover:-translate-y-1 ${online ? 'ring-2 ring-green-400 ring-offset-1 ring-offset-transparent' : ''}`}
                      title={`${member.displayName} ${online ? '(Online)' : '(Offline)'}`}
                    />
                  ) : (
                    <div className={`w-8 h-8 rounded-full border-2 border-white/20 bg-blue-100 flex items-center justify-center text-blue-600 text-[10px] font-bold uppercase transition-transform group-hover:-translate-y-1 ${online ? 'ring-2 ring-green-400 ring-offset-1 ring-offset-transparent' : ''}`} title={`${member.displayName} ${online ? '(Online)' : '(Offline)'}`}>
                      {member.displayName?.charAt(0) || "?"}
                    </div>
                  )}
                    <div className={`absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full border border-white/50 ${online ? 'bg-green-500' : 'bg-gray-400'}`} />
                </div>
              );
            })}
          </div>

          <div className="flex items-center gap-3">
            <button 
              onClick={() => setShowAutomationModal(true)}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-bold transition-all shadow-lg active-shrink ${
                scribeMode 
                  ? "bg-amber-600 hover:bg-amber-700 text-white shadow-amber-900/40" 
                  : "bg-blue-600 hover:bg-blue-700 text-white shadow-blue-500/40"
              }`}
              title={scribeMode ? "Vontade de Enki" : "Automações"}
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
              <span className="hidden md:inline">{scribeMode ? "Vontade de Enki" : "Automações"}</span>
            </button>

            <button 
              onClick={() => setShowSettings(true)}
              className="p-2 text-white/80 hover:text-white hover:bg-white/10 rounded-full transition-all active-shrink hidden sm:block"
              title="Configurações"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
            </button>
            
            <button 
              onClick={() => { setCommandCenterTab("notifications"); setShowCommandCenter(true); }}
              className="p-2 text-white/80 hover:text-white hover:bg-white/10 rounded-full transition-all relative active-shrink"
              title={scribeMode ? "Decretos" : "Notificações"}
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" /></svg>
            </button>

            <button 
              onClick={() => { setCommandCenterTab("activities"); setShowCommandCenter(true); }}
              className={`p-2 rounded-full transition-all active-shrink hidden sm:block ${showCommandCenter && commandCenterTab === 'activities' ? "bg-white text-blue-600" : "text-white/80 hover:text-white hover:bg-white/10"}`}
              title="Histórico de Atividades"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
            </button>

            {/* More Menu for Mobile */}
            <div className="relative block sm:hidden">
              <button 
                onClick={() => setShowMobileMenu(!showMobileMenu)}
                className={`p-2 rounded-full transition-all ${showMobileMenu ? "bg-white text-blue-600" : "text-white/80 hover:text-white hover:bg-white/10"}`}
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 5v.01M12 12v.01M12 19v.01M12 6a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2z" /></svg>
              </button>

              {showMobileMenu && (
                <div className="absolute right-0 mt-2 w-56 bg-white rounded-xl shadow-2xl border border-gray-100 z-[110] p-2 animate-in fade-in zoom-in-95 duration-200 text-gray-800">
                  <button 
                    onClick={() => { setShowSettings(true); setShowMobileMenu(false); }}
                    className="w-full flex items-center gap-3 px-4 py-3 text-sm hover:bg-gray-50 rounded-lg transition-colors"
                  >
                    <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                    Configurações
                  </button>
                  <button 
                    onClick={() => { setCommandCenterTab("activities"); setShowCommandCenter(true); setShowMobileMenu(false); }}
                    className="w-full flex items-center gap-3 px-4 py-3 text-sm hover:bg-gray-50 rounded-lg transition-colors"
                  >
                    <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                    Atividades
                  </button>
                  <button 
                    onClick={() => { setShowBgMenu(true); setShowMobileMenu(false); }}
                    className="w-full flex items-center gap-3 px-4 py-3 text-sm hover:bg-gray-50 rounded-lg transition-colors"
                  >
                    <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                    Plano de Fundo
                  </button>
                  <button 
                    onClick={() => { setIsInviting(true); setShowMobileMenu(false); }}
                    className="w-full flex items-center gap-3 px-4 py-3 text-sm hover:bg-gray-50 rounded-lg transition-colors text-blue-600 font-bold"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" /></svg>
                    {scribeMode ? "Convocar" : "Convidar"}
                  </button>
                </div>
              )}
            </div>

            <button 
              onClick={() => setIsInviting(true)}
              className="bg-white/10 hover:bg-white/20 text-white text-sm font-semibold px-4 py-1.5 rounded-md flex items-center gap-2 transition-all hidden sm:flex"
            >
              {scribeMode ? "Convocar" : "Convidar"}
            </button>
          </div>

          {/* Global BG Menu for Mobile */}
          {showBgMenu && (
            <div className="fixed inset-0 z-[200] sm:hidden flex items-end justify-center bg-black/40 backdrop-blur-sm" onClick={() => setShowBgMenu(false)}>
              <div className="bg-white w-full rounded-t-3xl p-6 animate-in slide-in-from-bottom duration-300 text-gray-800" onClick={e => e.stopPropagation()}>
                <div className="flex justify-between items-center mb-6">
                  <h4 className="font-bold text-lg">Personalizar Fundo</h4>
                  <button onClick={() => setShowBgMenu(false)} className="p-2 bg-gray-100 rounded-full">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                  </button>
                </div>
                
                <div className="space-y-6 max-h-[60vh] overflow-y-auto pb-10">
                  <div>
                    <span className="text-[10px] font-bold text-gray-400 uppercase mb-3 block tracking-widest">Gradientes Premium</span>
                    <div className="grid grid-cols-2 gap-3">
                      {GRADIENTS.map(g => (
                        <button
                          key={g.value}
                          onClick={() => { updateBoardBackground(boardId!, g.value); setShowBgMenu(false); }}
                          className={`h-16 rounded-xl bg-gradient-to-br ${g.value} border-4 ${board?.background === g.value ? 'border-blue-500 scale-95' : 'border-transparent shadow-sm'}`}
                        />
                      ))}
                    </div>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-gray-400 uppercase mb-3 block tracking-widest">Cores Sólidas</span>
                    <div className="grid grid-cols-4 gap-3">
                      {COLORS.map(c => (
                        <button
                          key={c.value}
                          onClick={() => { updateBoardBackground(boardId!, c.value); setShowBgMenu(false); }}
                          className={`h-10 rounded-lg border-2 ${board?.background === c.value ? 'border-blue-500 scale-95' : 'border-transparent shadow-sm'}`}
                          style={{ backgroundColor: c.value }}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Desktop BG Menu Dropdown */}
          <div className="hidden sm:block">
            {showBgMenu && (
              <div className="absolute right-4 mt-2 w-72 bg-white rounded-xl shadow-2xl border border-gray-100 z-[100] p-4 animate-in fade-in zoom-in-95 duration-200 text-gray-800">
                <h4 className="font-bold text-sm mb-3">Plano de Fundo</h4>
                <div className="space-y-4">
                  <div>
                    <span className="text-[10px] font-bold text-gray-400 uppercase mb-2 block">Gradientes Premium</span>
                    <div className="grid grid-cols-2 gap-2">
                      {GRADIENTS.map(g => (
                        <button
                          key={g.value}
                          onClick={() => { updateBoardBackground(boardId!, g.value); setShowBgMenu(false); }}
                          className={`h-12 rounded-lg bg-gradient-to-br ${g.value} border-2 ${board?.background === g.value ? 'border-blue-500 scale-95' : 'border-transparent hover:scale-105'} transition-all`}
                          title={g.name}
                        />
                      ))}
                    </div>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-gray-400 uppercase mb-2 block">Cores Sólidas</span>
                    <div className="grid grid-cols-4 gap-2">
                      {COLORS.map(c => (
                        <button
                          key={c.value}
                          onClick={() => { updateBoardBackground(boardId!, c.value); setShowBgMenu(false); }}
                          className={`h-8 rounded-md border-2 ${board?.background === c.value ? 'border-blue-500 scale-95' : 'border-transparent hover:scale-110'} transition-all`}
                          style={{ backgroundColor: c.value }}
                          title={c.name}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </nav>

      <main className="flex-1 overflow-x-auto overflow-y-hidden p-4">
        <DndContext
          sensors={sensors}
          collisionDetection={closestCorners}
          onDragStart={onDragStart}
          onDragOver={onDragOver}
          onDragEnd={onDragEnd}
        >
          <div className="flex-1 flex overflow-x-auto overflow-y-hidden p-4 items-start gap-4 custom-scrollbar">
            {viewMode === 'kanban' && (
              <>
                <SortableContext
                  items={lists.map((l) => l.id!)}
                  strategy={horizontalListSortingStrategy}
                >
                  {lists.map((list) => (
                    <ListContainer 
                      key={list.id} 
                      list={list} 
                      cards={getFilteredCards(list.id!)} 
                      tags={board?.tags}
                      onAddCard={handleAddCard}
                      onCardClick={setActiveCard}
                      currentUserProfile={currentUserProfile}
                      customFieldDefinitions={board?.customFieldDefinitions}
                    />
                  ))}
                </SortableContext>

                {/* Add List Button */}
                <div className="w-72 shrink-0">
                  {!isAddingList ? (
                    <button
                      onClick={() => setIsAddingList(true)}
                      className="w-full bg-white/20 hover:bg-white/30 backdrop-blur-sm text-white font-semibold p-3 rounded-lg flex items-center gap-2 transition-all"
                    >
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
                      {scribeMode ? "Adicionar Coluna de Ur" : "Adicionar outra lista"}
                    </button>
                  ) : (
                    <div className="bg-theme-surface p-3 rounded-lg shadow-xl border border-theme animate-in fade-in slide-in-from-top-2 duration-200">
                      <form onSubmit={handleAddList}>
                        <input
                          autoFocus
                          type="text"
                          placeholder={scribeMode ? "Título da Coluna..." : "Insira o título da lista..."}
                          value={newListTitle}
                          onChange={(e) => setNewListTitle(e.target.value)}
                          className="w-full px-3 py-2 bg-theme-card text-theme-main border border-theme rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                        />
                        <div className="flex items-center gap-2 mt-3">
                          <button
                            type="submit"
                            className="bg-blue-600 text-white text-sm px-4 py-1.5 rounded-md hover:bg-blue-700 font-semibold shadow-sm transition-all"
                          >
                            {scribeMode ? "Erguer Coluna" : "Adicionar lista"}
                          </button>
                          <button
                            type="button"
                            onClick={() => setIsAddingList(false)}
                            className="text-theme-secondary hover:text-theme-main p-1.5 transition-colors"
                          >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                          </button>
                        </div>
                      </form>
                    </div>
                  )}
                </div>
              </>
            )}

            {viewMode === 'table' && board && (
              <TableView 
                cards={getFilteredCards()} 
                lists={lists} 
                board={board}
                tags={board.tags}
                onCardClick={setActiveCard}
                scribeMode={scribeMode}
              />
            )}

            {viewMode === 'calendar' && board && (
              <CalendarView 
                cards={getFilteredCards()} 
                board={board}
                onCardClick={setActiveCard}
                scribeMode={scribeMode}
              />
            )}
          </div>

          <DragOverlay>
            {activeDragList ? (
              <ListContainer
                list={activeDragList}
                cards={cards.filter((c) => c.listId === activeDragList.id)}
                onAddCard={() => {}}
                onCardClick={() => {}}
              />
            ) : null}
            {activeDragCard ? (
              <CardItem card={activeDragCard} onClick={() => {}} />
            ) : null}
          </DragOverlay>
        </DndContext>
      </main>

      {/* Modals */}
      {activeCard && (
        <CardModal 
          card={activeCard} 
          board={board || undefined}
          boardMembers={members}
          onClose={() => setActiveCard(null)} 
        />
      )}

      {isInviting && boardId && (
        <InviteModal
          boardId={boardId}
          boardTitle={board?.title || ""}
          onClose={() => setIsInviting(false)}
        />
      )}

      {showCommandCenter && boardId && (
        <CommandCenter 
          boardId={boardId} 
          members={members}
          initialTab={commandCenterTab}
          onClose={() => setShowCommandCenter(false)} 
          scribeMode={scribeMode}
        />
      )}

      {showSettings && (
        <SettingsModal 
          board={board || undefined} 
          cards={cards} 
          lists={lists}
          onClose={() => setShowSettings(false)} 
        />
      )}
      
      {showAutomationModal && boardId && (
        <AutomationModal boardId={boardId} onClose={() => setShowAutomationModal(false)} />
      )}
    </div>
  );
};
