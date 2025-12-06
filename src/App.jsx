import React, { useState, useEffect, useRef } from 'react';
import { Play, RotateCcw, Shuffle, Brain, Pause, Activity, Settings2, Timer, Hash, Footprints, ArrowUp, ArrowDown, ArrowLeft, ArrowRight } from 'lucide-react';

// --- Constants & Helper Functions ---

const GRID_SIZE = 4;
const TILE_COUNT = GRID_SIZE * GRID_SIZE;
const TARGET_STATE = Array.from({ length: TILE_COUNT }, (_, i) => (i + 1) % TILE_COUNT);

// Heuristic: Misplaced Tiles
const h_misplaced = (state) => {
  let count = 0;
  for (let i = 0; i < TILE_COUNT; i++) {
    if (state[i] !== 0 && state[i] !== TARGET_STATE[i]) count++;
  }
  return count;
};

// Heuristic: Manhattan Distance
const h_manhattan = (state) => {
  let distance = 0;
  for (let i = 0; i < TILE_COUNT; i++) {
    const val = state[i];
    if (val !== 0) {
      const curRow = Math.floor(i / GRID_SIZE);
      const curCol = i % GRID_SIZE;
      const targetIdx = val - 1; 
      const targetRow = Math.floor(targetIdx / GRID_SIZE);
      const targetCol = targetIdx % GRID_SIZE;
      distance += Math.abs(curRow - targetRow) + Math.abs(curCol - targetCol);
    }
  }
  return distance;
};

// --- CSS Styles ---
const styles = `
  :root {
    --bg-app: #09090b;
    --bg-card: rgba(24, 24, 27, 0.5);
    --bg-tile: #27272a;
    --bg-tile-hover: #3f3f46;
    --border-color: #27272a;
    --text-primary: #fafafa;
    --text-secondary: #a1a1aa;
    --text-muted: #52525b;
    --accent-color: #6366f1;
    --accent-hover: #4f46e5;
    --success-color: #10b981;
    --danger-color: #ef4444;
    --radius: 0.5rem;
  }

  * { box-sizing: border-box; }

  body {
    margin: 0;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
    background-color: var(--bg-app);
    color: var(--text-primary);
  }

  .app-container {
    min-height: 100vh;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 1.5rem;
  }

  .layout-grid {
    display: grid;
    grid-template-columns: 1fr;
    gap: 3rem;
    width: 100%;
    max-width: 1024px;
    align-items: start;
  }

  @media (min-width: 1024px) {
    .layout-grid {
      grid-template-columns: 1fr 1fr;
    }
    .sticky-panel {
      position: sticky;
      top: 2rem;
    }
  }

  /* --- Components --- */

  .card {
    background-color: var(--bg-card);
    border: 1px solid var(--border-color);
    border-radius: 0.75rem;
    padding: 1rem;
    box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06);
    position: relative;
  }

  .board-container {
    display: flex;
    flex-direction: column;
    align-items: center;
  }

  .board-grid {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 0.75rem;
    width: 360px;
    height: 360px;
  }

  .tile {
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 1.875rem;
    font-weight: 700;
    border-radius: var(--radius);
    cursor: pointer;
    transition: all 0.2s ease;
    background-color: var(--bg-tile);
    color: var(--text-primary);
    border: 1px solid var(--border-color);
    user-select: none;
  }

  .tile:hover {
    background-color: var(--bg-tile-hover);
    border-color: #52525b;
  }

  .tile.correct {
    color: rgba(16, 185, 129, 0.9);
    border-color: rgba(16, 185, 129, 0.3);
  }

  .tile.empty {
    visibility: hidden;
  }

  .loading-overlay {
    position: absolute;
    top: 0; left: 0; right: 0; bottom: 0;
    background-color: rgba(9, 9, 11, 0.85);
    backdrop-filter: blur(2px);
    border-radius: 0.75rem;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    z-index: 10;
  }

  .spinner {
    width: 2rem;
    height: 2rem;
    border: 3px solid var(--text-muted);
    border-top-color: var(--text-primary);
    border-radius: 50%;
    animation: spin 1s linear infinite;
    margin-bottom: 1rem;
  }

  @keyframes spin { to { transform: rotate(360deg); } }

  /* --- Controls --- */

  .header h1 {
    font-size: 1.875rem;
    font-weight: 700;
    margin: 0 0 0.5rem 0;
    letter-spacing: -0.025em;
  }

  .header p {
    color: var(--text-secondary);
    margin: 0;
  }

  .controls-stack {
    display: flex;
    flex-direction: column;
    gap: 1.5rem;
    width: 100%;
    max-width: 28rem;
    margin: 0 auto;
  }

  .button-group {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.75rem;
  }

  .btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border-radius: var(--radius);
    font-size: 0.875rem;
    font-weight: 500;
    height: 2.5rem;
    padding: 0 1rem;
    cursor: pointer;
    transition: background-color 0.2s;
    border: none;
    outline: none;
  }
  
  .btn:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }

  .btn-primary {
    background-color: #fafafa;
    color: #18181b;
  }
  .btn-primary:hover:not(:disabled) {
    background-color: #e4e4e7;
  }

  .btn-secondary {
    background-color: #18181b;
    color: #fafafa;
    border: 1px solid var(--border-color);
  }
  .btn-secondary:hover:not(:disabled) {
    background-color: #27272a;
  }

  .btn-outline {
    background: transparent;
    border: 1px solid var(--border-color);
    color: #fafafa;
  }
  .btn-outline:hover:not(:disabled) {
    background-color: var(--bg-tile);
  }

  .btn-large {
    width: 100%;
    height: 3rem;
    font-size: 1rem;
    background-color: var(--text-primary);
    color: var(--bg-app);
  }
  .btn-large:hover:not(:disabled) {
    opacity: 0.9;
  }

  .btn-play {
    width: 100%;
    background-color: rgba(99, 102, 241, 0.1);
    color: #a5b4fc;
    border: 1px solid rgba(99, 102, 241, 0.2);
  }
  .btn-play:hover:not(:disabled) {
    background-color: rgba(99, 102, 241, 0.2);
  }

  /* --- Stats & Select --- */

  .config-section {
    padding-top: 1.5rem;
    border-top: 1px solid var(--border-color);
    display: flex;
    flex-direction: column;
    gap: 1.5rem;
  }

  .select-wrapper {
    position: relative;
  }

  .custom-select {
    width: 100%;
    height: 2.5rem;
    appearance: none;
    background-color: #09090b;
    border: 1px solid var(--border-color);
    border-radius: var(--radius);
    padding: 0 0.75rem;
    color: var(--text-primary);
    font-size: 0.875rem;
  }
  
  .select-icon {
    position: absolute;
    right: 0.75rem;
    top: 50%;
    transform: translateY(-50%);
    pointer-events: none;
    color: var(--text-muted);
  }

  .stats-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 1rem;
  }

  .stat-box {
    background-color: rgba(24, 24, 27, 0.5);
    border: 1px solid rgba(39, 39, 42, 0.5);
    border-radius: var(--radius);
    padding: 1rem;
  }

  .stat-label {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    font-size: 0.75rem;
    text-transform: uppercase;
    color: var(--text-muted);
    font-weight: 600;
    margin-bottom: 0.25rem;
  }

  .stat-value {
    font-family: monospace;
    font-size: 1.25rem;
    color: #e4e4e7;
  }

  .status-line {
    margin-top: 2rem;
    display: flex;
    gap: 2rem;
    font-size: 0.875rem;
    font-weight: 500;
    color: var(--text-muted);
  }
  
  .status-item {
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }

  .status-success {
    color: var(--success-color);
    animation: fadeIn 0.5s ease;
  }

  @keyframes fadeIn { from { opacity: 0; transform: translateY(5px); } to { opacity: 1; transform: translateY(0); } }

  .error-msg {
    padding: 0.75rem;
    background-color: rgba(127, 29, 29, 0.2);
    border: 1px solid rgba(127, 29, 29, 0.5);
    color: #fca5a5;
    font-size: 0.875rem;
    border-radius: var(--radius);
    text-align: center;
  }

  /* --- Step List --- */
  .step-list-container {
    margin-top: 1rem;
    border: 1px solid var(--border-color);
    border-radius: var(--radius);
    background-color: rgba(24, 24, 27, 0.3);
    height: 16rem;
    display: flex;
    flex-direction: column;
    overflow: hidden;
  }
  
  .step-list-header {
    padding: 0.75rem;
    background-color: rgba(24, 24, 27, 0.8);
    border-bottom: 1px solid var(--border-color);
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: 0.75rem;
    color: var(--text-secondary);
    font-weight: 600;
  }

  .step-count-badge {
    background-color: #27272a;
    padding: 0.125rem 0.5rem;
    border-radius: 9999px;
    color: #d4d4d8;
  }

  .step-list-content {
    flex: 1;
    overflow-y: auto;
    padding: 0.5rem;
  }
  /* Custom scrollbar */
  .step-list-content::-webkit-scrollbar { width: 6px; }
  .step-list-content::-webkit-scrollbar-track { background: transparent; }
  .step-list-content::-webkit-scrollbar-thumb { background: #3f3f46; border-radius: 3px; }

  .step-item {
    width: 100%;
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.5rem 0.75rem;
    border-radius: 0.25rem;
    font-size: 0.75rem;
    color: var(--text-secondary);
    background: transparent;
    border: none;
    cursor: pointer;
    text-align: left;
  }

  .step-item:hover {
    background-color: rgba(39, 39, 42, 0.5);
    color: #e4e4e7;
  }

  .step-item.active {
    background-color: rgba(99, 102, 241, 0.15);
    color: #c7d2fe;
    border: 1px solid rgba(99, 102, 241, 0.2);
  }

  .step-index {
    font-family: monospace;
    width: 2rem;
    opacity: 0.5;
  }
  
  .step-detail {
    flex: 1;
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }
  
  .step-tile-val {
    font-weight: 700;
    font-size: 0.875rem;
    color: #fff;
  }
`;

// --- Components (Plain CSS) ---

const StepList = ({ path, currentIndex, onStepClick }) => {
  const listRef = useRef(null);

  // Generate steps data
  const steps = path.slice(1).map((state, i) => {
    const prevState = path[i];
    const emptyIdxCurr = state.indexOf(0);
    const movedTile = prevState[emptyIdxCurr]; 
    
    // Determine direction
    const emptyIdxPrev = prevState.indexOf(0);
    const diff = emptyIdxCurr - emptyIdxPrev;
    let direction = null;
    let dirText = "";
    
    if (diff === 1) { direction = <ArrowLeft size={14} />; dirText = "Left"; }
    else if (diff === -1) { direction = <ArrowRight size={14} />; dirText = "Right"; }
    else if (diff === GRID_SIZE) { direction = <ArrowUp size={14} />; dirText = "Up"; }
    else if (diff === -GRID_SIZE) { direction = <ArrowDown size={14} />; dirText = "Down"; }

    return { index: i + 1, tile: movedTile, direction, dirText };
  });

  // Auto-scroll
  useEffect(() => {
    if (listRef.current && currentIndex > 0) {
      const activeElement = listRef.current.children[currentIndex - 1];
      if (activeElement) {
        activeElement.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    }
  }, [currentIndex]);

  if (steps.length === 0) return null;

  return (
    <div className="step-list-container">
      <div className="step-list-header">
        <span>解题步骤 (Solution Steps)</span>
        <span className="step-count-badge">{steps.length} 步</span>
      </div>
      <div ref={listRef} className="step-list-content">
        {steps.map((step) => {
          const isActive = currentIndex === step.index;
          return (
            <button
              key={step.index}
              onClick={() => onStepClick(step.index)}
              className={`step-item ${isActive ? 'active' : ''}`}
            >
              <span className="step-index">{step.index}.</span>
              <div className="step-detail">
                <span>Move</span>
                <span className="step-tile-val">{step.tile}</span>
                <span style={{ opacity: 0.7, display: 'flex', alignItems: 'center', gap: '4px' }}>
                  {step.direction} {step.dirText}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};

// --- Main App ---

export default function App() {
  const [board, setBoard] = useState([...TARGET_STATE]);
  const [isSolving, setIsSolving] = useState(false);
  const [solutionPath, setSolutionPath] = useState(null);
  const [playbackIndex, setPlaybackIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [stats, setStats] = useState({ nodes: 0, time: 0, cost: 0, status: 'idle' });
  const [heuristicType, setHeuristicType] = useState('manhattan');
  const [errorMsg, setErrorMsg] = useState(null);
  const playbackRef = useRef(null);

  // --- Logic Same as Before ---
  const moveTile = (index) => {
    if (isSolving || isPlaying) return;
    const emptyIndex = board.indexOf(0);
    const row = Math.floor(index / GRID_SIZE);
    const col = index % GRID_SIZE;
    const emptyRow = Math.floor(emptyIndex / GRID_SIZE);
    const emptyCol = emptyIndex % GRID_SIZE;

    if (Math.abs(row - emptyRow) + Math.abs(col - emptyCol) === 1) {
      const newBoard = [...board];
      [newBoard[index], newBoard[emptyIndex]] = [newBoard[emptyIndex], newBoard[index]];
      setBoard(newBoard);
      setSolutionPath(null);
      setStats({ ...stats, status: 'idle' });
      setErrorMsg(null);
    }
  };

  const handleShuffle = () => {
    setSolutionPath(null);
    setIsPlaying(false);
    setPlaybackIndex(0);
    setStats({ ...stats, status: 'idle' });
    setErrorMsg(null);

    let current = [...TARGET_STATE];
    let emptyIdx = 15;
    let lastMove = -1;
    const moves = 30; // Reduced shuffle steps
    for (let i = 0; i < moves; i++) {
      const neighbors = [];
      const row = Math.floor(emptyIdx / GRID_SIZE);
      const col = emptyIdx % GRID_SIZE;
      if (row > 0) neighbors.push(emptyIdx - GRID_SIZE);
      if (row < GRID_SIZE - 1) neighbors.push(emptyIdx + GRID_SIZE);
      if (col > 0) neighbors.push(emptyIdx - 1);
      if (col < GRID_SIZE - 1) neighbors.push(emptyIdx + 1);
      const validNeighbors = neighbors.filter(n => n !== lastMove);
      const nextIdx = validNeighbors[Math.floor(Math.random() * validNeighbors.length)];
      [current[emptyIdx], current[nextIdx]] = [current[nextIdx], current[emptyIdx]];
      lastMove = emptyIdx;
      emptyIdx = nextIdx;
    }
    setBoard(current);
  };

  const runSolver = async () => {
    setIsSolving(true);
    setStats({ nodes: 0, time: 0, cost: 0, status: 'searching' });
    setErrorMsg(null);

    setTimeout(() => {
      const startTime = performance.now();
      const startStateStr = board.toString();
      const targetStateStr = TARGET_STATE.toString();
      const openSet = new Map();
      const closedSet = new Set();
      const pq = []; 
      const hFunc = heuristicType === 'manhattan' ? h_manhattan : h_misplaced;

      const startNode = {
        state: board,
        g: 0,
        h: hFunc(board),
        f: 0 + hFunc(board),
        parent: null
      };

      pq.push(startNode);
      openSet.set(startStateStr, startNode.g);

      let visitedNodes = 0;
      let solution = null;
      const MAX_NODES = 50000; 

      while (pq.length > 0) {
        pq.sort((a, b) => a.f - b.f);
        const current = pq.shift();
        const currentStr = current.state.toString();
        visitedNodes++;

        if (currentStr === targetStateStr) {
          solution = current;
          break;
        }

        if (visitedNodes > MAX_NODES) {
          setErrorMsg(`超时: 搜索节点超过 ${MAX_NODES}。请重试或打乱。`);
          setIsSolving(false);
          return;
        }

        closedSet.add(currentStr);
        const emptyIdx = current.state.indexOf(0);
        const row = Math.floor(emptyIdx / GRID_SIZE);
        const col = emptyIdx % GRID_SIZE;
        const neighborsIdx = [];
        if (row > 0) neighborsIdx.push(emptyIdx - GRID_SIZE);
        if (row < GRID_SIZE - 1) neighborsIdx.push(emptyIdx + GRID_SIZE);
        if (col > 0) neighborsIdx.push(emptyIdx - 1);
        if (col < GRID_SIZE - 1) neighborsIdx.push(emptyIdx + 1);

        for (const idx of neighborsIdx) {
          const newState = [...current.state];
          [newState[emptyIdx], newState[idx]] = [newState[idx], newState[emptyIdx]];
          const newStateStr = newState.toString();
          if (closedSet.has(newStateStr)) continue;

          const gScore = current.g + 1;
          const hScore = hFunc(newState);
          const fScore = gScore + hScore;
          const existingG = openSet.get(newStateStr);

          if (existingG === undefined || gScore < existingG) {
            const neighborNode = {
              state: newState,
              g: gScore,
              h: hScore,
              f: fScore,
              parent: current
            };
            openSet.set(newStateStr, gScore);
            pq.push(neighborNode);
          }
        }
      }

      const endTime = performance.now();
      
      if (solution) {
        const path = [];
        let curr = solution;
        while (curr) {
          path.unshift(curr.state);
          curr = curr.parent;
        }
        setSolutionPath(path);
        setPlaybackIndex(0);
        setStats({
          nodes: visitedNodes,
          time: (endTime - startTime).toFixed(1),
          cost: path.length - 1,
          status: 'solved'
        });
        setIsPlaying(true);
      } else {
        setErrorMsg("无解 (理论上不应发生)");
        setStats({ ...stats, status: 'failed' });
      }
      setIsSolving(false);
    }, 100);
  };

  useEffect(() => {
    if (isPlaying && solutionPath && playbackIndex < solutionPath.length - 1) {
      playbackRef.current = setTimeout(() => {
        setBoard(solutionPath[playbackIndex + 1]);
        setPlaybackIndex(prev => prev + 1);
      }, 300);
    } else if (playbackIndex >= solutionPath?.length - 1) {
      setIsPlaying(false);
    }
    return () => clearTimeout(playbackRef.current);
  }, [isPlaying, playbackIndex, solutionPath]);

  const togglePlayback = () => {
    if (playbackIndex >= solutionPath?.length - 1) {
      setBoard(solutionPath[0]);
      setPlaybackIndex(0);
      setIsPlaying(true);
    } else {
      setIsPlaying(!isPlaying);
    }
  };

  const jumpToStep = (index) => {
    setIsPlaying(false);
    setPlaybackIndex(index);
    setBoard(solutionPath[index]);
  };

  return (
    <>
      <style>{styles}</style>
      <div className="app-container">
        <div className="layout-grid">
          
          {/* Left: Board Section */}
          <div className="board-container sticky-panel">
            <div className="card">
              <div className="board-grid">
                {board.map((val, idx) => {
                   const isCorrect = val !== 0 && val === idx + 1;
                   return (
                    <div
                      key={`${idx}-${val}`}
                      onClick={() => moveTile(idx)}
                      className={`tile ${val === 0 ? 'empty' : ''} ${isCorrect && !isSolving ? 'correct' : ''}`}
                    >
                      {val}
                    </div>
                  );
                })}
              </div>

              {/* Loading Overlay */}
              {isSolving && (
                <div className="loading-overlay">
                  <div className="spinner" />
                  <span style={{color: '#e4e4e7', fontWeight: 500}}>计算路径中...</span>
                </div>
              )}
            </div>

             {/* Quick Status */}
             <div className="status-line">
               <div className="status-item">
                  <Activity size={16} />
                  <span>{stats.status === 'idle' ? '准备就绪' : stats.status === 'searching' ? '搜索中...' : '已完成'}</span>
               </div>
               {stats.status === 'solved' && (
                 <div className="status-item status-success">
                   <Footprints size={16} />
                   <span>{stats.cost} 步最优解</span>
                 </div>
               )}
             </div>
          </div>

          {/* Right: Controls Section */}
          <div className="controls-stack">
            <div className="header">
              <h1>15-Puzzle Solver</h1>
              <p>基于 A* 算法的交互式滑块拼图求解演示。</p>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div className="button-group">
                 <button className="btn btn-secondary" onClick={handleShuffle} disabled={isSolving || isPlaying}>
                   <Shuffle size={16} style={{marginRight: '0.5rem'}} /> 打乱
                 </button>
                 <button className="btn btn-outline" onClick={() => { setBoard([...TARGET_STATE]); setSolutionPath(null); }} disabled={isSolving || isPlaying}>
                   <RotateCcw size={16} style={{marginRight: '0.5rem'}} /> 重置
                 </button>
              </div>

              <button className="btn btn-large" onClick={runSolver} disabled={isSolving || isPlaying || board.toString() === TARGET_STATE.toString()}>
                <Brain size={20} style={{marginRight: '0.5rem'}} /> 智能求解
              </button>

              {/* Playback & Steps */}
              {solutionPath && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', paddingTop: '0.5rem' }}>
                   <div style={{ animation: 'fadeIn 0.5s ease' }}>
                      <button className="btn btn-play" onClick={togglePlayback}>
                        {isPlaying ? <Pause size={16} style={{marginRight: '0.5rem'}} /> : <Play size={16} style={{marginRight: '0.5rem'}} />}
                        {isPlaying ? '暂停演示' : playbackIndex === 0 ? '播放求解过程' : '继续播放'}
                      </button>
                   </div>
                   
                   <StepList 
                      path={solutionPath} 
                      currentIndex={playbackIndex} 
                      onStepClick={jumpToStep}
                   />
                </div>
              )}
            </div>

            {/* Configuration & Details */}
            <div className="config-section">
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                <label style={{ fontSize: '0.75rem', fontWeight: 600, color: '#52525b', textTransform: 'uppercase' }}>算法设置</label>
                <div className="select-wrapper">
                  <select 
                    className="custom-select"
                    value={heuristicType}
                    onChange={(e) => setHeuristicType(e.target.value)}
                    disabled={isSolving || isPlaying}
                  >
                    <option value="manhattan">Manhattan Distance (Fast)</option>
                    <option value="misplaced">Misplaced Tiles (Slow - Comparison)</option>
                  </select>
                  <div className="select-icon"><Settings2 size={16} /></div>
                </div>
              </div>

              <div className="stats-grid">
                <div className="stat-box">
                  <div className="stat-label">
                    <Timer size={14} /> 耗时
                  </div>
                  <div className="stat-value">{stats.time} <span style={{fontSize: '0.875rem', color: '#52525b'}}>ms</span></div>
                </div>
                <div className="stat-box">
                  <div className="stat-label">
                    <Hash size={14} /> 节点
                  </div>
                  <div className="stat-value">{stats.nodes}</div>
                </div>
              </div>
            </div>
            
            {errorMsg && (
              <div className="error-msg">
                {errorMsg}
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}