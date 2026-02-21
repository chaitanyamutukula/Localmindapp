'use client';

import { useEffect, useState, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import { 
  Search, Plus, Filter, Trash2, Pin, X, ExternalLink, 
  Film, Play, BookOpen, FileText, Gamepad2, Layout, Image as ImageIcon,
  Music, CheckSquare, Square, MoreHorizontal
} from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface Item {
  id: string;
  title: string;
  url: string;
  type: string;
  image: string;
  videoData: string;
  content: string;
  price: string;
  date: string;
  pinned: boolean;
  isVertical: boolean;
  user_id?: string;
}

export default function Dashboard() {
  const [items, setItems] = useState<Item[]>([]);
  const [searchTerm, setSearchInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const [showFilterMenu, setShowFilterMenu] = useState(false);
  
  const [selectedItem, setSelectedItem] = useState<Item | null>(null);
  const [isDetailOpen, setDetailOpen] = useState(false);
  const [isEditMode, setEditMode] = useState(false);
  const [isAddOpen, setAddOpen] = useState(false);
  const [isDeleteOpen, setDeleteOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Form States
  const [editTitle, setEditTitle] = useState('');
  const [editType, setEditType] = useState('link');
  const [editUrl, setEditUrl] = useState('');
  const [editPrice, setEditPrice] = useState('');
  const [editContent, setEditContent] = useState('');
  const [editImage, setEditImage] = useState('');

  // Add Form States
  const [addType, setAddType] = useState('link');
  const [addUrl, setAddUrl] = useState('');
  const [addTitle, setAddTitle] = useState('');
  const [addContent, setAddContent] = useState('');
  const [addPrice, setAddPrice] = useState('');
  
  const [isDragOver, setIsDragOver] = useState(false);
  const [isTrashOver, setIsTrashOver] = useState(false);

  useEffect(() => {
    fetchItems();
  }, []);

  async function fetchItems() {
    setLoading(true);
    const { data, error } = await supabase
      .from('items')
      .select('*')
      .order('pinned', { ascending: false })
      .order('date', { ascending: false });

    if (error) console.error('Error fetching items:', error);
    else setItems(data || []);
    setLoading(false);
  }

  const filteredItems = items.filter(item => {
    const matchesSearch = (item.title + (item.content || '')).toLowerCase().includes(searchTerm.toLowerCase());
    const matchesFilter = filter === 'all' || item.type === filter;
    return matchesSearch && matchesFilter;
  });

  // --- Handlers ---

  const openDetail = (item: Item) => {
    setSelectedItem(item);
    setEditTitle(item.title || '');
    setEditType(item.type || 'link');
    setEditUrl(item.url || '');
    setEditPrice(item.price || '');
    setEditContent(item.content || '');
    setEditImage(item.image || '');
    setEditMode(false);
    setDetailOpen(true);
  };

  const closeModals = () => {
    setDetailOpen(false);
    setAddOpen(false);
    setDeleteOpen(false);
    setEditMode(false);
    setSelectedItem(null);
  };

  const handleTogglePin = async () => {
    if (!selectedItem) return;
    const newPinned = !selectedItem.pinned;
    const { error } = await supabase
      .from('items')
      .update({ pinned: newPinned })
      .eq('id', selectedItem.id);

    if (!error) {
      setSelectedItem({ ...selectedItem, pinned: newPinned });
      fetchItems();
    }
  };

  const handleSaveEdit = async () => {
    if (!selectedItem) return;
    setIsSaving(true);
    
    const updates = {
      title: editType === 'image' ? '' : editTitle,
      type: editType,
      url: editUrl,
      price: editType === 'product' ? editPrice : '',
      content: editContent,
      image: editImage,
    };

    const { error } = await supabase
      .from('items')
      .update(updates)
      .eq('id', selectedItem.id);

    if (!error) {
      setSelectedItem({ ...selectedItem, ...updates });
      fetchItems();
      setEditMode(false);
    }
    setIsSaving(false);
  };

  const handleDelete = async () => {
    if (!selectedItem) return;
    const { error } = await supabase
      .from('items')
      .delete()
      .eq('id', selectedItem.id);

    if (!error) {
      fetchItems();
      closeModals();
    }
  };

  const toBase64 = (file: File): Promise<string> => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = error => reject(error);
  });

  const captureVideoMetadata = (file: File): Promise<{ thumbnail: string, isVertical: boolean }> => {
    return new Promise((resolve) => {
        const video = document.createElement('video');
        video.preload = 'metadata';
        video.muted = true;
        const url = URL.createObjectURL(file);
        video.src = url;
        const timeout = setTimeout(() => { URL.revokeObjectURL(url); resolve({ thumbnail: '', isVertical: false }); }, 3000);
        video.onloadedmetadata = () => {
            const isVertical = video.videoHeight > video.videoWidth;
            video.currentTime = Math.min(video.duration / 2, 1);
            video.onseeked = () => {
                clearTimeout(timeout);
                const canvas = document.createElement('canvas');
                const scale = 400 / Math.max(video.videoWidth, video.videoHeight);
                canvas.width = video.videoWidth * scale; canvas.height = video.videoHeight * scale;
                const ctx = canvas.getContext('2d'); ctx?.drawImage(video, 0, 0, canvas.width, canvas.height);
                const thumbnail = canvas.toDataURL('image/jpeg', 0.7); URL.revokeObjectURL(url); resolve({ thumbnail, isVertical });
            };
        };
        video.onerror = () => { clearTimeout(timeout); URL.revokeObjectURL(url); resolve({ thumbnail: '', isVertical: false }); };
    });
  };

  const handleAdd = async () => {
    setIsSaving(true);
    let finalTitle = addTitle;
    let finalImage = addUrl;
    let videoData = '';
    let isVertical = false;

    // Smart Scrape for URLs
    if (addType === 'link' || addType === 'video' || addType === 'movie') {
      try {
        const res = await fetch(`/api/scrape?url=${encodeURIComponent(addUrl)}`);
        const meta = await res.json();
        if (!finalTitle) finalTitle = meta.title;
        if (!finalImage) finalImage = meta.image;
      } catch (e) {}
    }

    // File Handling
    const fileInput = document.getElementById('add-file') as HTMLInputElement;
    const videoInput = document.getElementById('add-video-file') as HTMLInputElement;
    if (addType === 'image' && fileInput?.files?.[0]) {
      finalImage = await toBase64(fileInput.files[0]);
    } else if (addType === 'video' && videoInput?.files?.[0]) {
      const meta = await captureVideoMetadata(videoInput.files[0]);
      finalImage = meta.thumbnail; isVertical = meta.isVertical;
      videoData = await toBase64(videoInput.files[0]);
    }

    const newItem = {
      title: addType === 'image' ? '' : (finalTitle || 'Untitled'),
      url: addUrl || '#',
      type: addType,
      image: finalImage,
      videoData: videoData,
      isVertical: isVertical,
      content: addContent,
      price: addType === 'product' ? addPrice : '',
      date: new Date().toISOString(),
      pinned: false
    };

    const { error } = await supabase.from('items').insert([newItem]);
    if (!error) { fetchItems(); setAddOpen(false); setAddTitle(''); setAddUrl(''); setAddContent(''); setAddPrice(''); setAddType('link'); }
    setIsSaving(false);
  };

  const toggleTodoItem = async (index: number) => {
    if (!selectedItem || selectedItem.type !== 'todo') return;
    const lines = selectedItem.content.split('\n');
    let line = lines[index];
    if (line.includes('[x]')) lines[index] = line.replace('[x]', '[ ]');
    else if (line.includes('[ ]')) lines[index] = line.replace('[ ]', '[x]');
    else lines[index] = '[x] ' + line;

    const newContent = lines.join('\n');
    const { error } = await supabase
      .from('items')
      .update({ content: newContent })
      .eq('id', selectedItem.id);

    if (!error) {
      setSelectedItem({ ...selectedItem, content: newContent });
      setItems(items.map(i => i.id === selectedItem.id ? { ...i, content: newContent } : i));
    }
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    const dt = e.dataTransfer;
    
    if (dt.files && dt.files.length > 0) {
      for (let file of Array.from(dt.files)) {
        const type = file.type.startsWith('video/') ? 'video' : (file.type.startsWith('image/') ? 'image' : null);
        if (!type) continue;
        let finalImage = '';
        let videoData = '';
        let isVertical = false;
        
        if (type === 'video') {
          const meta = await captureVideoMetadata(file);
          finalImage = meta.thumbnail;
          isVertical = meta.isVertical;
          videoData = await toBase64(file);
        } else {
          finalImage = await toBase64(file);
        }

        const newItem = {
          title: type === 'image' ? '' : file.name,
          url: '#',
          type: type,
          image: finalImage,
          videoData: videoData,
          isVertical: isVertical,
          content: '',
          price: '',
          date: new Date().toISOString(),
          pinned: false
        };
        await supabase.from('items').insert([newItem]);
      }
      fetchItems();
    } else {
      const url = dt.getData('URL') || dt.getData('text/uri-list');
      const text = dt.getData('text/plain');
      if (url) {
        let type = 'link';
        if (url.match(/\.(jpeg|jpg|gif|png|webp)$/i)) type = 'image';
        else if (url.match(/\.(mp4|webm|ogg)$/i)) type = 'video';
        
        const newItem = {
          title: type === 'image' ? '' : 'Shared Link',
          url: url,
          type: type,
          image: type === 'image' ? url : '',
          content: '',
          date: new Date().toISOString(),
          pinned: false
        };
        await supabase.from('items').insert([newItem]);
        fetchItems();
      } else if (text) {
        const newItem = {
          title: 'Shared Note',
          content: text,
          type: 'note',
          date: new Date().toISOString(),
          pinned: false
        };
        await supabase.from('items').insert([newItem]);
        fetchItems();
      }
    }
  };

  // --- UI Helpers ---

  const getIcon = (type: string) => {
    switch(type) {
      case 'movie': return <Film size={14} />;
      case 'video': return <Play size={14} fill="currentColor" />;
      case 'book': return <BookOpen size={14} />;
      case 'article': return <FileText size={14} />;
      case 'game': return <Gamepad2 size={14} />;
      case 'app': return <Layout size={14} />;
      case 'image': return <ImageIcon size={14} />;
      case 'music': return <Music size={14} />;
      default: return null;
    }
  };

  const getYouTubeId = (url: string) => {
    if (!url || typeof url !== 'string') return null;
    const m = url.match(/^.*(youtu.be\/|v\/|u\/\w\/|embed\/|shorts\/|watch\?v=|&v=)([^#&?]*).*/);
    return (m && m[2].length >= 11) ? m[2] : null;
  };

  return (
    <div className="flex flex-col md:flex-row h-screen overflow-hidden bg-[#FAFAFA]">
      
      {/* Desktop Sidebar */}
      <nav className="hidden md:flex w-[72px] bg-white border-r border-black/5 flex-col items-center py-8 z-50">
        <div className="mb-auto">
          <img src="/logo.svg" alt="Logo" className="w-8 h-8 cursor-pointer hover:scale-110 transition-transform" onClick={() => window.location.reload()} />
        </div>
        <div className="flex flex-col gap-6 items-center">
          <button className={cn("p-2 text-gray-400 hover:text-black", showFilterMenu && "text-black bg-gray-50 rounded-xl")} onClick={() => setShowFilterMenu(!showFilterMenu)}>
            <Filter size={20} strokeWidth={2.2} />
          </button>
          <button 
            className={cn("p-2 text-gray-400 hover:text-red-500 rounded-xl transition-all", isTrashOver && "bg-red-50 text-red-600 scale-125")}
            onDragOver={(e) => { e.preventDefault(); setIsTrashOver(true); }}
            onDragLeave={() => setIsTrashOver(false)}
            onDrop={async (e) => {
              e.preventDefault(); setIsTrashOver(false);
              const id = e.dataTransfer.getData('text/plain');
              if (id) { await supabase.from('items').delete().eq('id', id); fetchItems(); }
            }}
          >
            <Trash2 size={20} strokeWidth={2.2} />
          </button>
        </div>
      </nav>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 relative">
        
        {/* Top Header */}
        <header className="h-[80px] md:h-[100px] flex items-center justify-center sticky top-0 bg-[#FAFAFA]/80 backdrop-blur-xl z-40 px-6">
          <div className="w-full max-w-[600px] bg-[#EEEEEE] rounded-full px-6 flex items-center focus-within:bg-white focus-within:shadow-xl transition-all duration-300">
            <input 
              type="text" 
              placeholder="Search your mind..." 
              className="w-full bg-transparent py-3 md:py-3.5 outline-none text-[16px]"
              value={searchTerm}
              onChange={(e) => setSearchInput(e.target.value)}
            />
          </div>
        </header>

        {/* Filter Popup (Desktop) */}
        {showFilterMenu && (
          <div className="hidden md:flex absolute left-4 bottom-24 bg-white rounded-2xl shadow-2xl border border-black/5 p-2 flex-col gap-1 min-w-[160px] z-[60] animate-in fade-in slide-in-from-bottom-4">
            {['all', 'movie', 'book', 'music', 'video', 'image', 'product', 'note', 'todo'].map((t) => (
              <button key={t} className={cn("text-left px-4 py-2 rounded-lg text-sm font-medium transition-colors", filter === t ? "bg-black text-white" : "text-gray-500 hover:bg-gray-50 hover:text-black")} onClick={() => { setFilter(t); setShowFilterMenu(false); }}>
                {t.charAt(0).toUpperCase() + t.slice(1)}
              </button>
            ))}
          </div>
        )}

        {/* Masonry Grid */}
        <div 
          className={cn("flex-1 overflow-y-auto px-4 md:px-10 pb-32 md:pb-24 pt-4 transition-colors", isDragOver && "bg-black/5")}
          onDragOver={(e) => { e.preventDefault(); setIsDragOver(true); }}
          onDragLeave={() => setIsDragOver(false)}
          onDrop={handleDrop}
        >
          {loading ? (
            <div className="flex items-center justify-center h-full text-gray-400 font-serif text-2xl animate-pulse">Opening your mind...</div>
          ) : filteredItems.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-center px-6">
              <h3 className="font-serif text-3xl text-gray-300 mb-2">Your mind is empty.</h3>
              <p className="text-sm text-gray-400">Share something to your LocalMind to see it here.</p>
            </div>
          ) : (
            <div className="columns-2 sm:columns-2 lg:columns-3 xl:columns-4 2xl:columns-5 gap-4 md:gap-6 max-w-[1800px] mx-auto">
              {filteredItems.map((item) => {
                const isNote = item.type === 'note', isTodo = item.type === 'todo', isMusic = item.type === 'music', isVideo = item.type === 'video', isMovie = item.type === 'movie';
                const vidId = getYouTubeId(item.url);
                const thumb = item.image || (vidId ? `https://img.youtube.com/vi/${vidId}/maxresdefault.jpg` : null);
                const isVertical = item.isVertical || (item.url && item.url.includes('/shorts/'));

                return (
                  <div 
                    key={item.id} 
                    className="break-inside-avoid mb-4 md:mb-6 cursor-pointer group active:scale-95 md:active:scale-100 transition-all duration-300"
                    onClick={() => openDetail(item)}
                    draggable
                    onDragStart={(e) => e.dataTransfer.setData('text/plain', item.id)}
                  >
                    {/* Media Component */}
                    {!isNote && !isTodo && thumb && (
                      <div className="rounded-[14px] md:rounded-[18px] overflow-hidden bg-[#F0F0F0] relative shadow-sm group-hover:shadow-md transition-shadow mb-2 md:mb-3">
                        <div className="absolute top-2 left-2 md:top-3 md:left-3 z-10 flex gap-1.5">
                          {item.pinned && <div className="bg-black p-1.5 rounded-lg shadow-md"><Pin size={12} className="text-white fill-white" /></div>}
                          {item.price ? <div className="bg-white px-2 py-1 rounded-lg text-[10px] font-extrabold shadow-sm">{item.price}</div> : (item.type !== 'music' && <div className="bg-white/95 backdrop-blur-sm p-1.5 rounded-lg shadow-sm text-black">{getIcon(item.type)}</div>)}
                        </div>
                        <img 
                          src={thumb} 
                          className={cn("w-full h-auto block object-cover", isMusic && "aspect-square rounded-full scale-90", isVertical ? "aspect-[9/16]" : isMovie ? "aspect-[2/3]" : "")} 
                          loading="lazy" 
                        />
                        {isVideo && item.videoData && <video src={item.videoData} className="absolute inset-0 w-full h-full object-cover opacity-0 group-hover:opacity-100 transition-opacity" muted loop playsInline onMouseEnter={e => e.currentTarget.play()} onMouseLeave={e => { e.currentTarget.pause(); e.currentTarget.currentTime = 0; }} />}
                      </div>
                    )}

                    {/* Text Components */}
                    {isNote || isTodo ? (
                      <div className="bg-white p-5 md:p-6 rounded-[18px] border border-black/5 shadow-sm group-hover:shadow-md transition-all">
                        <div className="flex justify-between items-start mb-3">
                          <h3 className="font-serif text-[18px] md:text-[20px] leading-tight text-black">{item.title || (isNote ? 'Note' : 'Todo')}</h3>
                          {item.pinned && <span className="text-black text-xs">★</span>}
                        </div>
                        {isNote ? <p className="text-sm text-gray-600 line-clamp-6 leading-relaxed whitespace-pre-wrap">{item.content}</p> : (
                          <div className="space-y-1.5">
                            {item.content.split('\n').slice(0, 5).map((l, idx) => {
                              const checked = l.trim().startsWith('[x]'), text = l.replace('[x]', '').replace('[ ]', '').trim();
                              return text ? (<div key={idx} className={cn("flex items-center gap-2 text-sm", checked ? "text-gray-300 line-through" : "text-gray-600")}>{checked ? <CheckSquare size={14} /> : <Square size={14} />}<span className="truncate">{text}</span></div>) : null;
                            })}
                          </div>
                        )}
                      </div>
                    ) : (
                      item.title && item.type !== 'image' && (
                        <div className="flex justify-between items-start px-1 md:px-2">
                          <h3 className="font-serif text-[16px] md:text-[18px] leading-tight text-black group-hover:text-gray-600 transition-colors">{item.title}</h3>
                          {item.pinned && <span className="text-black text-xs">★</span>}
                        </div>
                      )
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Mobile Bottom Navigation */}
        <nav className="md:hidden fixed bottom-0 left-0 right-0 h-20 bg-white/90 backdrop-blur-2xl border-t border-black/5 px-8 flex items-center justify-between z-[100] pb-safe">
          <button className="text-gray-400 p-2" onClick={() => window.location.reload()}><Layout size={24} /></button>
          <button className="bg-black text-white w-12 h-12 rounded-2xl flex items-center justify-center shadow-xl -mt-10 border-4 border-[#FAFAFA]" onClick={() => setAddOpen(true)}><Plus size={28} /></button>
          <button className={cn("text-gray-400 p-2", showFilterMenu && "text-black")} onClick={() => setShowFilterMenu(!showFilterMenu)}><Filter size={24} /></button>
        </nav>

        {/* Mobile Filter Overlay */}
        {showFilterMenu && (
          <div className="md:hidden fixed inset-0 bg-black/40 backdrop-blur-sm z-[110] flex items-end" onClick={() => setShowFilterMenu(false)}>
            <div className="bg-white w-full rounded-t-[32px] p-8 animate-in slide-in-from-bottom-full duration-300" onClick={e => e.stopPropagation()}>
              <div className="w-12 h-1.5 bg-gray-100 rounded-full mx-auto mb-8" />
              <div className="grid grid-cols-3 gap-4">
                {['all', 'movie', 'book', 'music', 'video', 'image', 'product', 'note', 'todo'].map((t) => (
                  <button key={t} className={cn("flex flex-col items-center gap-2 p-4 rounded-2xl transition-all", filter === t ? "bg-black text-white" : "bg-gray-50 text-gray-500")} onClick={() => { setFilter(t); setShowFilterMenu(false); }}>
                    <div className="scale-110">{getIcon(t) || <Layout size={18} />}</div>
                    <span className="text-[10px] font-bold uppercase tracking-widest">{t}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* --- Modals --- */}

      {isDetailOpen && selectedItem && (
        <div className="modal-overlay z-[200]" onClick={(e) => { if(e.target === e.currentTarget) closeModals(); }}>
          <div className={cn("modal-content detail-card !h-auto md:!h-[85vh] max-h-[90vh] overflow-y-auto md:overflow-hidden", (selectedItem.type === 'video' && !selectedItem.isVertical) ? "layout-column" : "layout-row flex-col md:flex-row")}>
            <button className="close-modal !fixed md:!absolute" onClick={closeModals}><X size={20} /></button>
            <div className="detail-media min-h-[300px] md:min-h-0 bg-black">
              {getYouTubeId(selectedItem.url) ? (
                <div className="yt-cover" style={{ backgroundImage: `url(${selectedItem.image || `https://img.youtube.com/vi/${getYouTubeId(selectedItem.url)}/maxresdefault.jpg`})`, backgroundSize: 'cover', backgroundPosition: 'center' }}>
                  <div className="w-16 h-16 bg-black/80 rounded-full flex items-center justify-center transition-transform hover:scale-110"><Play size={24} fill="white" className="text-white ml-1" /></div>
                  <a href={`https://www.youtube.com/watch?v=${getYouTubeId(selectedItem.url)}`} target="_blank" className="action-btn !bg-red-600 !text-white !rounded-full !px-8 !py-3 absolute bottom-8 font-bold shadow-xl hover:scale-105 transition-all text-sm" onClick={(e) => e.stopPropagation()}>Watch on YouTube</a>
                </div>
              ) : selectedItem.videoData || (selectedItem.url && selectedItem.url.match(/\.(mp4|webm|ogg)$/i)) ? (
                <video src={selectedItem.videoData || selectedItem.url} controls autoPlay loop muted className="w-full h-full" />
              ) : selectedItem.image ? ( <img src={selectedItem.image} alt={selectedItem.title} className="w-full h-full object-contain" /> ) : <div className="w-full h-full flex items-center justify-center text-white/20"><Layout size={64} /></div>}
            </div>
            <div className="detail-sidebar w-full md:w-[400px]">
              {!isEditMode ? (
                <div className="flex flex-col h-full">
                  <div className="detail-meta mb-6"><span className="px-3 py-1 bg-black text-white rounded-full text-[10px] font-bold tracking-widest uppercase">{selectedItem.type}</span></div>
                  <h2 className="font-serif text-3xl md:text-4xl mb-4 leading-tight">{selectedItem.title || 'Untitled'}</h2>
                  {selectedItem.price && <div className="price-display text-2xl font-serif mb-6">{selectedItem.price}</div>}
                  {(selectedItem.type === 'note' || selectedItem.type === 'todo') && (
                    <div className="note-text text-gray-700 text-lg leading-relaxed whitespace-pre-wrap mb-8">
                      {selectedItem.type === 'todo' ? (
                        <div className="space-y-4">
                          {selectedItem.content.split('\n').map((line, idx) => {
                            const checked = line.trim().startsWith('[x]'), text = line.replace('[x]', '').replace('[ ]', '').trim();
                            if (!text && !checked && line.trim() === "") return null;
                            return (<div key={idx} className={cn("flex items-start gap-3 transition-opacity", checked && "opacity-40 line-through")}><input type="checkbox" checked={checked} onChange={() => toggleTodoItem(idx)} className="w-5 h-5 mt-1 cursor-pointer accent-black rounded-lg" /><span>{text || "(Empty item)"}</span></div>);
                          })}
                        </div>
                      ) : selectedItem.content}
                    </div>
                  )}
                  <p className="text-[11px] text-gray-400 mt-auto pt-8">Saved on {new Date(selectedItem.date).toLocaleDateString()}</p>
                  <div className="detail-actions mt-6 pt-6 border-t border-gray-100 flex flex-col gap-3">
                    <div className="flex gap-3">
                      {selectedItem.url && selectedItem.url !== '#' && ( <a href={selectedItem.url} target="_blank" className="action-btn btn-black flex-1">Open <ExternalLink size={14} className="ml-2" /></a> )}
                      <button className={cn("action-btn flex-1", selectedItem.pinned && "btn-black")} onClick={handleTogglePin}>
                        {selectedItem.pinned ? 'Unpin' : 'Pin'}
                      </button>
                      <button className="action-btn flex-1" onClick={() => setEditMode(true)}>Edit</button>
                    </div>
                    <button className="action-btn btn-danger w-full" onClick={() => setDeleteOpen(true)}>Delete</button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col h-full gap-4">
                  <select className="form-input" value={editType} onChange={e => setEditType(e.target.value)}>{['link', 'note', 'todo', 'product', 'movie', 'book', 'video', 'music', 'image'].map(t => ( <option key={t} value={t}>{t.toUpperCase()}</option> ))}</select>
                  <input className="form-input" placeholder="Title" value={editTitle} onChange={e => setEditTitle(e.target.value)} />
                  <input className="form-input" placeholder="Source URL" value={editUrl} onChange={e => setEditUrl(e.target.value)} />
                  {editType === 'product' && <input className="form-input" placeholder="Price" value={editPrice} onChange={e => setEditPrice(e.target.value)} />}
                  {(editType === 'note' || editType === 'todo') && ( <textarea className="form-input flex-1 min-h-[200px]" placeholder="Content..." value={editContent} onChange={e => setEditContent(e.target.value)} /> )}
                  <input className="form-input" placeholder="Image URL" value={editImage} onChange={e => setEditImage(e.target.value)} />
                  <div className="flex gap-3 mt-auto pt-6 border-t border-gray-100"><button className="action-btn flex-1" onClick={() => setEditMode(false)}>Cancel</button><button className="action-btn btn-black flex-1" onClick={handleSaveEdit} disabled={isSaving}>{isSaving ? 'Saving...' : 'Save'}</button></div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Add Modal */}
      {isAddOpen && (
        <div className="modal-overlay z-[300]" onClick={(e) => { if(e.target === e.currentTarget) closeModals(); }}>
          <div className="modal-content p-8 w-full max-w-[420px] mx-4">
            <h3 className="font-serif text-3xl mb-8">Add to Mind</h3>
            <div className="flex flex-col gap-4">
              <select className="form-input !mb-0" value={addType} onChange={e => setAddType(e.target.value)}>
                <option value="link">LINK</option><option value="note">NOTE</option><option value="todo">TODO</option><option value="product">PRODUCT</option><option value="image">IMAGE FILE</option><option value="video">VIDEO FILE</option>
              </select>
              {addType !== 'note' && addType !== 'todo' && addType !== 'image' && addType !== 'video' && ( <input className="form-input !mb-0" placeholder="Paste URL here..." value={addUrl} onChange={e => setAddUrl(e.target.value)} /> )}
              {addType === 'image' && <input id="add-file" type="file" className="form-input !mb-0" accept="image/*" />}
              {addType === 'video' && <input id="add-video-file" type="file" className="form-input !mb-0" accept="video/*" />}
              {(addType === 'note' || addType === 'todo') && ( <textarea className="form-input h-40 !mb-0" placeholder="Write something..." value={addContent} onChange={e => setAddContent(e.target.value)} /> )}
              <input className="form-input !mb-0" placeholder="Title (Optional)" value={addTitle} onChange={e => setAddTitle(e.target.value)} />
              {addType === 'product' && ( <input className="form-input !mb-0" placeholder="Price (e.g. $99)" value={addPrice} onChange={e => setAddPrice(e.target.value)} /> )}
              <div className="flex gap-3 mt-4"><button className="action-btn flex-1" onClick={closeModals}>Cancel</button><button className="action-btn btn-black flex-1" onClick={handleAdd} disabled={isSaving}>{isSaving ? 'Adding...' : 'Add Item'}</button></div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Modal */}
      {isDeleteOpen && (
        <div className="modal-overlay z-[400]" onClick={(e) => { if(e.target === e.currentTarget) closeModals(); }}>
          <div className="modal-content p-8 w-[320px] text-center">
            <h3 className="font-serif text-2xl mb-2">Forget this?</h3>
            <p className="text-sm text-gray-500 mb-8">This cannot be undone.</p>
            <div className="flex gap-3"><button className="action-btn flex-1" onClick={() => setDeleteOpen(false)}>Keep</button><button className="action-btn btn-danger flex-1" onClick={handleDelete}>Forget</button></div>
          </div>
        </div>
      )}
    </div>
  );
}
