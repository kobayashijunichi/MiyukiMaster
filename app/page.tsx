"use client";

import { useState, useMemo } from "react";
import { menuItems, categoryLabels, type MenuItem } from "@/lib/menuData";

type SortKey = "kana" | "price";
type Tab = "menu" | "order" | "recommend";

const categoryColors: Record<string, string> = {
  O: "tag-O", D: "tag-D", Do: "tag-Do", T: "tag-T", M: "tag-M", G: "tag-G", Sp: "tag-Sp",
};

function formatPrice(price: number | null): string {
  if (price === null) return "品切れ";
  return `¥${price.toLocaleString()}`;
}

export default function Home() {
  const [activeTab, setActiveTab] = useState<Tab>("menu");
  const [searchText, setSearchText] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [selectedGenre, setSelectedGenre] = useState("");
  const [showSoldOut, setShowSoldOut] = useState(false);
  const [sortKey, setSortKey] = useState<SortKey>("kana");
  const [sortAsc, setSortAsc] = useState(true);

  const [selectedItems, setSelectedItems] = useState<Map<number, number>>(new Map());

  const [budget, setBudget] = useState<string>("2000");
  const [recommendResult, setRecommendResult] = useState<MenuItem[] | null>(null);

  const allGenres = useMemo(() => [...new Set(menuItems.map(m => m.genre))].sort(), []);
  const allCategories = useMemo(() => [...new Set(menuItems.map(m => m.category))], []);

  const filtered = useMemo(() => {
    let items = menuItems.filter(item => {
      if (!showSoldOut && item.soldOut) return false;
      if (selectedCategory && item.category !== selectedCategory) return false;
      if (selectedGenre && item.genre !== selectedGenre) return false;
      if (searchText) {
        const q = searchText.toLowerCase();
        if (!item.name.toLowerCase().includes(q) && !item.kana.toLowerCase().includes(q)) return false;
      }
      return true;
    });

    items.sort((a, b) => {
      let va: string | number = "";
      let vb: string | number = "";
      if (sortKey === "kana") { va = a.kana; vb = b.kana; }
      else if (sortKey === "price") { va = a.price ?? 99999; vb = b.price ?? 99999; }
      if (va < vb) return sortAsc ? -1 : 1;
      if (va > vb) return sortAsc ? 1 : -1;
      return 0;
    });

    return items;
  }, [searchText, selectedCategory, selectedGenre, showSoldOut, sortKey, sortAsc]);

  const orderTotal = useMemo(() => {
    let total = 0;
    selectedItems.forEach((qty, id) => {
      const item = menuItems.find(m => m.id === id);
      if (item?.price) total += item.price * qty;
    });
    return total;
  }, [selectedItems]);

  const orderList = useMemo(() => {
    const result: { item: MenuItem; qty: number }[] = [];
    selectedItems.forEach((qty, id) => {
      const item = menuItems.find(m => m.id === id);
      if (item) result.push({ item, qty });
    });
    return result;
  }, [selectedItems]);

  function toggleItem(item: MenuItem) {
    if (item.soldOut) return;
    setSelectedItems(prev => {
      const next = new Map(prev);
      if (next.has(item.id)) {
        next.delete(item.id);
      } else {
        next.set(item.id, 1);
      }
      return next;
    });
  }

  function changeQty(id: number, delta: number) {
    setSelectedItems(prev => {
      const next = new Map(prev);
      const current = next.get(id) ?? 0;
      const newQty = current + delta;
      if (newQty <= 0) next.delete(id);
      else next.set(id, newQty);
      return next;
    });
  }

  function generateRecommend() {
    const budgetNum = parseInt(budget);
    if (isNaN(budgetNum) || budgetNum <= 0) return;

    const available = menuItems.filter(m => !m.soldOut && m.price !== null && m.price <= budgetNum);
    if (available.length === 0) { setRecommendResult([]); return; }

    const teishoku = available.filter(m => m.category === "T");
    const don = available.filter(m => m.category === "Do");
    const men = available.filter(m => m.category === "M");
    const sides = available.filter(m => m.category === "O" && (m.price ?? 0) <= 500);
    const drinks = available.filter(m => m.category === "D" && (m.price ?? 0) <= 500);

    let result: MenuItem[] = [];
    let remaining = budgetNum;

    const mains = [...teishoku, ...don, ...men].filter(m => (m.price ?? 0) <= remaining);
    if (mains.length > 0) {
      const main = mains[Math.floor(Math.random() * Math.min(mains.length, 8))];
      result.push(main);
      remaining -= main.price!;
    }

    const affordableDrinks = drinks.filter(m => (m.price ?? 0) <= remaining);
    if (affordableDrinks.length > 0) {
      const drink = affordableDrinks[Math.floor(Math.random() * affordableDrinks.length)];
      result.push(drink);
      remaining -= drink.price!;
    }

    const usedIds = new Set(result.map(r => r.id));
    const affordableSides = sides.filter(m => (m.price ?? 0) <= remaining && !usedIds.has(m.id));
    const shuffledSides = [...affordableSides].sort(() => Math.random() - 0.5);
    for (const side of shuffledSides) {
      if (remaining - (side.price ?? 0) < 0) continue;
      result.push(side);
      remaining -= side.price!;
      if (result.length >= 5) break;
    }

    setRecommendResult(result);
  }

  function applyRecommend() {
    if (!recommendResult) return;
    const next = new Map<number, number>();
    recommendResult.forEach(item => {
      next.set(item.id, (next.get(item.id) ?? 0) + 1);
    });
    setSelectedItems(next);
    setActiveTab("order");
  }

  function toggleSort(key: SortKey) {
    if (sortKey === key) setSortAsc(a => !a);
    else { setSortKey(key); setSortAsc(true); }
  }

  const summaryStats = useMemo(() => {
    const avail = menuItems.filter(m => !m.soldOut && m.price !== null);
    const prices = avail.map(m => m.price!);
    return {
      total: menuItems.length,
      available: avail.length,
      soldOut: menuItems.filter(m => m.soldOut).length,
      minPrice: Math.min(...prices),
      maxPrice: Math.max(...prices),
      avgPrice: Math.round(prices.reduce((a, b) => a + b, 0) / prices.length),
    };
  }, []);

  return (
    <div
      className="noren-pattern"
      style={{ height: "100vh", display: "flex", flexDirection: "column", overflow: "hidden" }}
    >
      {/* ── 固定ヘッダー ── */}
      <header style={{ background: "linear-gradient(135deg, #8b0000 0%, #c0392b 50%, #8b0000 100%)", borderBottom: "4px solid #5c0000", flexShrink: 0 }}>
        <div className="max-w-6xl mx-auto px-4 py-4">
          <div className="flex items-center gap-4">
            <div className="text-white">
              <div style={{ fontSize: "11px", letterSpacing: "4px", opacity: 0.85 }}>清瀬の名店</div>
              <h1 style={{ fontSize: "32px", fontWeight: "bold", letterSpacing: "6px", textShadow: "2px 2px 4px rgba(0,0,0,0.5)" }}>
                みゆき食堂
              </h1>
              <div style={{ fontSize: "13px", letterSpacing: "2px", opacity: 0.85 }}>MIYUKI MASTER — メニューダッシュボード</div>
            </div>
            <div className="ml-auto text-right text-white opacity-90" style={{ fontSize: "12px" }}>
              <div>全 <strong>{summaryStats.total}</strong> 品</div>
              <div>提供中 <strong style={{ color: "#90EE90" }}>{summaryStats.available}</strong> 品</div>
              <div>品切れ <strong style={{ color: "#FFB6C1" }}>{summaryStats.soldOut}</strong> 品</div>
            </div>
          </div>
        </div>
      </header>

      {/* ── 統計バー ── */}
      <div style={{ background: "#5c3d1e", borderBottom: "2px solid #3d2610", flexShrink: 0 }}>
        <div className="max-w-6xl mx-auto px-4 py-2 flex gap-6 flex-wrap" style={{ fontSize: "13px", color: "#f5e6c8" }}>
          <span>最安値 <strong style={{ color: "#ffd700" }}>¥{summaryStats.minPrice}</strong></span>
          <span>最高値 <strong style={{ color: "#ffd700" }}>¥{summaryStats.maxPrice.toLocaleString()}</strong></span>
          <span>平均価格 <strong style={{ color: "#ffd700" }}>¥{summaryStats.avgPrice}</strong></span>
          {selectedItems.size > 0 && (
            <span className="ml-auto" style={{ color: "#ffd700", fontWeight: "bold" }}>
              注文中: {selectedItems.size}品　合計 ¥{orderTotal.toLocaleString()}
            </span>
          )}
        </div>
      </div>

      {/* ── タブナビ ── */}
      <div style={{ background: "#3d2610", borderBottom: "3px solid #8b5e3c", flexShrink: 0 }}>
        <div className="max-w-6xl mx-auto px-4 flex gap-1 pt-2">
          {([["menu", "📋 メニュー一覧"], ["order", `🛒 注文・料金計算${selectedItems.size > 0 ? ` (${selectedItems.size})` : ""}`], ["recommend", "🎲 おまかせオーダー"]] as [Tab, string][]).map(([tab, label]) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              style={{
                padding: "8px 20px", fontSize: "14px", fontWeight: "bold",
                borderRadius: "4px 4px 0 0", border: "2px solid #8b5e3c",
                borderBottom: "none", cursor: "pointer", transition: "all 0.15s",
                background: activeTab === tab ? "#f5e6c8" : "#5c3d1e",
                color: activeTab === tab ? "#2c1a0e" : "#f5e6c8",
              }}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* ===== メニュータブ ===== */}
      {activeTab === "menu" && (
        <>
          {/* 検索・フィルタ（固定） */}
          <div style={{ flexShrink: 0, background: "#f5e6c8", borderBottom: "2px solid #c8a878" }}>
            <div className="max-w-6xl mx-auto px-4 py-3">
              <div className="showa-card p-3">
                <div className="flex flex-wrap gap-3 items-end">
                  <div className="flex flex-col gap-1" style={{ minWidth: "200px", flex: "1 1 200px" }}>
                    <label style={{ fontSize: "12px", fontWeight: "bold", color: "#5c3d1e" }}>🔍 メニュー検索</label>
                    <input
                      type="text"
                      placeholder="メニュー名・読み仮名で検索"
                      value={searchText}
                      onChange={e => setSearchText(e.target.value)}
                      style={{ width: "100%" }}
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label style={{ fontSize: "12px", fontWeight: "bold", color: "#5c3d1e" }}>カテゴリ</label>
                    <select value={selectedCategory} onChange={e => setSelectedCategory(e.target.value)}>
                      <option value="">全て</option>
                      {allCategories.map(c => (
                        <option key={c} value={c}>{categoryLabels[c] ?? c}</option>
                      ))}
                    </select>
                  </div>
                  <div className="flex flex-col gap-1">
                    <label style={{ fontSize: "12px", fontWeight: "bold", color: "#5c3d1e" }}>ジャンル</label>
                    <select value={selectedGenre} onChange={e => setSelectedGenre(e.target.value)}>
                      <option value="">全て</option>
                      {allGenres.map(g => (
                        <option key={g} value={g}>{g}</option>
                      ))}
                    </select>
                  </div>
                  <label className="flex items-center gap-2 cursor-pointer" style={{ fontSize: "13px", color: "#5c3d1e" }}>
                    <input type="checkbox" checked={showSoldOut} onChange={e => setShowSoldOut(e.target.checked)} />
                    品切れも表示
                  </label>
                  <div className="ml-auto flex gap-2 items-center">
                    <span style={{ fontSize: "12px", color: "#5c3d1e", fontWeight: "bold" }}>ソート:</span>
                    {(["kana", "price"] as SortKey[]).map(key => (
                      <button
                        key={key}
                        onClick={() => toggleSort(key)}
                        style={{
                          padding: "4px 10px", fontSize: "12px", borderRadius: "3px",
                          border: "2px solid #8b5e3c", cursor: "pointer",
                          background: sortKey === key ? "#8b5e3c" : "transparent",
                          color: sortKey === key ? "white" : "#5c3d1e", fontWeight: "bold",
                        }}
                      >
                        {key === "kana" ? "カナ" : "価格"}
                        {sortKey === key ? (sortAsc ? " ▲" : " ▼") : ""}
                      </button>
                    ))}
                  </div>
                </div>
                <div style={{ marginTop: "6px", fontSize: "12px", color: "#5c3d1e" }}>
                  {filtered.length} 件表示　※クリックで注文に追加
                </div>
              </div>
            </div>
          </div>

          {/* メニューグリッド（スクロール） */}
          <div style={{ flex: 1, overflowY: "auto" }}>
            <div className="max-w-6xl mx-auto px-4 py-4">
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: "10px" }}>
                {filtered.map(item => {
                  const isSelected = selectedItems.has(item.id);
                  const qty = selectedItems.get(item.id) ?? 0;
                  return (
                    <div
                      key={item.id}
                      onClick={() => toggleItem(item)}
                      className="showa-card relative"
                      style={{
                        padding: "12px", cursor: item.soldOut ? "not-allowed" : "pointer",
                        border: isSelected ? "2px solid #c0392b" : undefined,
                        background: isSelected ? "#fff0ee" : undefined,
                        transition: "all 0.15s", opacity: item.soldOut ? 0.65 : 1,
                      }}
                    >
                      <div className="flex justify-between items-start gap-2">
                        <div style={{ flex: 1 }}>
                          <div style={{ fontSize: "14px", fontWeight: "bold", color: "#2c1a0e", lineHeight: "1.3", marginBottom: "4px" }}>
                            {item.name}
                          </div>
                          <div style={{ fontSize: "11px", color: "#8b6040" }}>{item.kana}</div>
                        </div>
                        <div style={{ textAlign: "right", flexShrink: 0 }}>
                          <div style={{ fontSize: "18px", fontWeight: "bold", color: item.soldOut ? "#999" : "#c0392b" }}>
                            {formatPrice(item.price)}
                          </div>
                          {item.count > 1 && (
                            <div style={{ fontSize: "10px", color: "#8b6040" }}>{item.count}種類</div>
                          )}
                        </div>
                      </div>
                      <div className="flex gap-1 mt-2 flex-wrap">
                        <span style={{
                          display: "inline-block", padding: "2px 8px", borderRadius: "2px",
                          fontSize: "11px", background: "#f0e8d8", color: "#5c3d1e", border: "1px solid #c8a878",
                        }}>
                          {item.genre}
                        </span>
                        {item.soldOut && (
                          <span style={{
                            display: "inline-block", padding: "2px 8px", borderRadius: "2px",
                            fontSize: "11px", background: "#555", color: "#fff", fontWeight: "bold",
                          }}>品切れ</span>
                        )}
                      </div>
                      {isSelected && (
                        <div style={{
                          position: "absolute", top: "6px", right: "6px",
                          background: "#c0392b", color: "white", borderRadius: "50%",
                          width: "22px", height: "22px", display: "flex",
                          alignItems: "center", justifyContent: "center",
                          fontSize: "12px", fontWeight: "bold", boxShadow: "1px 1px 3px rgba(0,0,0,0.3)",
                        }}>
                          {qty > 1 ? qty : "✓"}
                        </div>
                      )}
                    </div>
                  );
                })}
                {filtered.length === 0 && (
                  <div style={{ gridColumn: "1/-1", textAlign: "center", padding: "40px", color: "#8b6040", fontSize: "16px" }}>
                    該当するメニューが見つかりません
                  </div>
                )}
              </div>
            </div>
          </div>
        </>
      )}

      {/* ===== 注文タブ（スクロール） ===== */}
      {activeTab === "order" && (
        <div style={{ flex: 1, overflowY: "auto" }}>
          <div className="max-w-6xl mx-auto px-4 py-4">
            {orderList.length === 0 ? (
              <div className="showa-card p-8 text-center">
                <div style={{ fontSize: "40px", marginBottom: "12px" }}>🍽️</div>
                <div style={{ fontSize: "18px", color: "#5c3d1e", fontWeight: "bold" }}>まだ何も選んでいません</div>
                <div style={{ fontSize: "14px", color: "#8b6040", marginTop: "8px" }}>メニュー一覧タブからお好きな料理をクリックして選んでください</div>
                <button className="showa-btn mt-4" onClick={() => setActiveTab("menu")}>メニューを見る</button>
              </div>
            ) : (
              <div style={{ display: "grid", gridTemplateColumns: "1fr 320px", gap: "16px" }}>
                <div>
                  <div className="showa-card p-4 mb-3" style={{ fontWeight: "bold", fontSize: "16px", color: "#2c1a0e" }}>
                    ご注文内容 ({orderList.length}品)
                  </div>
                  <div className="flex flex-col gap-2">
                    {orderList.map(({ item, qty }) => (
                      <div key={item.id} className="showa-card p-3 flex items-center gap-3">
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontSize: "14px", fontWeight: "bold", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{item.name}</div>
                          <div style={{ fontSize: "12px", color: "#8b6040" }}>{item.genre}</div>
                        </div>
                        <div style={{ display: "flex", alignItems: "center", gap: "8px", flexShrink: 0 }}>
                          <button onClick={e => { e.stopPropagation(); changeQty(item.id, -1); }} style={{
                            width: "28px", height: "28px", borderRadius: "50%", border: "2px solid #8b5e3c",
                            background: "#fff", cursor: "pointer", fontSize: "16px", fontWeight: "bold",
                            display: "flex", alignItems: "center", justifyContent: "center", color: "#5c3d1e",
                          }}>－</button>
                          <span style={{ fontSize: "16px", fontWeight: "bold", minWidth: "24px", textAlign: "center" }}>{qty}</span>
                          <button onClick={e => { e.stopPropagation(); changeQty(item.id, 1); }} style={{
                            width: "28px", height: "28px", borderRadius: "50%", border: "2px solid #8b5e3c",
                            background: "#fff", cursor: "pointer", fontSize: "16px", fontWeight: "bold",
                            display: "flex", alignItems: "center", justifyContent: "center", color: "#5c3d1e",
                          }}>＋</button>
                        </div>
                        <div style={{ fontSize: "16px", fontWeight: "bold", color: "#c0392b", minWidth: "80px", textAlign: "right", flexShrink: 0 }}>
                          ¥{((item.price ?? 0) * qty).toLocaleString()}
                        </div>
                        <button onClick={() => toggleItem(item)} style={{
                          background: "none", border: "none", cursor: "pointer", color: "#999", fontSize: "18px", padding: "4px", flexShrink: 0,
                        }}>✕</button>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="showa-card p-4" style={{ position: "sticky", top: "16px" }}>
                    <div style={{ fontSize: "16px", fontWeight: "bold", marginBottom: "16px", color: "#2c1a0e", borderBottom: "2px solid #8b5e3c", paddingBottom: "8px" }}>
                      お会計
                    </div>
                    {orderList.map(({ item, qty }) => (
                      <div key={item.id} className="flex justify-between" style={{ fontSize: "13px", marginBottom: "4px", color: "#5c3d1e" }}>
                        <span style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", marginRight: "8px" }}>{item.name}</span>
                        <span style={{ flexShrink: 0 }}>×{qty} ¥{((item.price ?? 0) * qty).toLocaleString()}</span>
                      </div>
                    ))}
                    <div style={{ borderTop: "2px solid #8b5e3c", marginTop: "12px", paddingTop: "12px" }}>
                      <div className="flex justify-between" style={{ fontSize: "24px", fontWeight: "bold", color: "#c0392b" }}>
                        <span>合計</span>
                        <span>¥{orderTotal.toLocaleString()}</span>
                      </div>
                    </div>
                    <div className="flex gap-2 mt-4">
                      <button className="showa-btn" style={{ flex: 1, background: "#888", borderColor: "#555" }} onClick={() => setSelectedItems(new Map())}>
                        クリア
                      </button>
                      <button className="showa-btn" style={{ flex: 1 }} onClick={() => setActiveTab("menu")}>
                        追加する
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ===== おまかせタブ（スクロール） ===== */}
      {activeTab === "recommend" && (
        <div style={{ flex: 1, overflowY: "auto" }}>
          <div className="max-w-6xl mx-auto px-4 py-4">
            <div className="showa-card p-6 mb-4">
              <h2 style={{ fontSize: "20px", fontWeight: "bold", marginBottom: "12px", color: "#2c1a0e" }}>
                🎲 おまかせオーダー
              </h2>
              <p style={{ fontSize: "14px", color: "#5c3d1e", marginBottom: "16px", lineHeight: "1.6" }}>
                予算を入力すると、予算内でバランスの良いオーダーをリコメンドします。
                定食・丼・麺類などのメインに、サイドメニューとドリンクを組み合わせて提案します。
              </p>
              <div className="flex gap-3 items-end flex-wrap">
                <div className="flex flex-col gap-1">
                  <label style={{ fontSize: "12px", fontWeight: "bold", color: "#5c3d1e" }}>予算 (円・税込)</label>
                  <input type="number" value={budget} onChange={e => setBudget(e.target.value)} min={100} step={100} style={{ width: "150px" }} />
                </div>
                <button className="showa-btn showa-btn-gold" onClick={generateRecommend}>
                  おまかせで決めて！
                </button>
              </div>
            </div>

            {recommendResult !== null && (
              <div className="showa-card p-6 mb-4">
                {recommendResult.length === 0 ? (
                  <div style={{ textAlign: "center", color: "#8b6040", padding: "20px" }}>
                    予算内で注文できるメニューが見つかりませんでした。予算を増やしてお試しください。
                  </div>
                ) : (
                  <>
                    <div style={{ fontSize: "16px", fontWeight: "bold", marginBottom: "16px", color: "#2c1a0e" }}>
                      おすすめオーダー　(予算: ¥{parseInt(budget).toLocaleString()})
                    </div>
                    <div className="flex flex-col gap-2 mb-4">
                      {recommendResult.map((item, i) => (
                        <div key={i} className="flex items-center gap-3" style={{
                          padding: "10px 14px", background: "#fdf3e3",
                          border: "2px solid #c8a878", borderRadius: "4px",
                        }}>
                          <span style={{ fontSize: "22px" }}>
                            {item.category === "T" ? "🍱" : item.category === "Do" ? "🍚" : item.category === "M" ? "🍜" : item.category === "D" ? "🥤" : "🍳"}
                          </span>
                          <div style={{ flex: 1 }}>
                            <div style={{ fontSize: "14px", fontWeight: "bold" }}>{item.name}</div>
                            <div style={{ fontSize: "11px", color: "#8b6040" }}>{item.genre}</div>
                          </div>
                          <span className={`menu-tag ${categoryColors[item.category] ?? "tag-O"}`}>
                            {categoryLabels[item.category] ?? item.category}
                          </span>
                          <div style={{ fontSize: "18px", fontWeight: "bold", color: "#c0392b" }}>
                            ¥{item.price?.toLocaleString()}
                          </div>
                        </div>
                      ))}
                    </div>
                    <div style={{ borderTop: "2px solid #8b5e3c", paddingTop: "12px" }}>
                      <div className="flex justify-between items-center flex-wrap gap-3">
                        <div>
                          <span style={{ fontSize: "14px", color: "#5c3d1e" }}>合計: </span>
                          <strong style={{ fontSize: "22px", color: "#c0392b" }}>
                            ¥{recommendResult.reduce((s, m) => s + (m.price ?? 0), 0).toLocaleString()}
                          </strong>
                          <span style={{ fontSize: "13px", color: "#8b6040", marginLeft: "8px" }}>
                            (残り ¥{(parseInt(budget) - recommendResult.reduce((s, m) => s + (m.price ?? 0), 0)).toLocaleString()})
                          </span>
                        </div>
                        <div className="flex gap-2">
                          <button className="showa-btn" style={{ background: "#666", borderColor: "#444" }} onClick={generateRecommend}>もう一度</button>
                          <button className="showa-btn showa-btn-gold" onClick={applyRecommend}>これで注文する</button>
                        </div>
                      </div>
                    </div>
                  </>
                )}
              </div>
            )}

            <div className="showa-card p-4">
              <div style={{ fontSize: "16px", fontWeight: "bold", marginBottom: "12px", color: "#2c1a0e" }}>
                📊 カテゴリ別メニュー数
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(130px, 1fr))", gap: "8px" }}>
                {Object.entries(categoryLabels).map(([cat, label]) => {
                  const avail = menuItems.filter(m => m.category === cat && !m.soldOut).length;
                  const total = menuItems.filter(m => m.category === cat).length;
                  return (
                    <div key={cat} style={{ padding: "10px", background: "#fdf3e3", border: "2px solid #c8a878", borderRadius: "4px", textAlign: "center" }}>
                      <div className={`menu-tag ${categoryColors[cat] ?? "tag-O"}`} style={{ marginBottom: "6px", display: "block" }}>{label}</div>
                      <div style={{ fontSize: "26px", fontWeight: "bold", color: "#2c1a0e" }}>{avail}</div>
                      <div style={{ fontSize: "11px", color: "#8b6040" }}>提供中 / 全{total}品</div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
