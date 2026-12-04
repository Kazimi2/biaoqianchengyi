import { useEffect, useReducer, useRef, useState } from 'react';
import { getNpc } from './data/npcs';
import { gameReducer } from './state/gameReducer';
import { loadGame, saveGame } from './state/persistence';
import { ArchiveScreen } from './screens/ArchiveScreen';
import { AtelierScreen } from './screens/AtelierScreen';
import { FirstImpressionScreen } from './screens/FirstImpressionScreen';
import { InvestigationScreen } from './screens/InvestigationScreen';
import { ResultScreen } from './screens/ResultScreen';
import { TitleScreen } from './screens/TitleScreen';
import { createId } from './utils';

export default function App() {
  const [loaded] = useState(loadGame);
  const [state, dispatch] = useReducer(gameReducer, loaded.state);
  const [saveFailed, setSaveFailed] = useState(false);
  const firstSave = useRef(true);
  const npc = state.run ? getNpc(state.run.npcId) : undefined;

  useEffect(() => {
    if (firstSave.current) {
      firstSave.current = false;
      if (loaded.recovered) return;
    }
    if (!saveGame(state)) setSaveFailed(true);
  }, [state, loaded.recovered]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [state.phase, state.run?.chapterIndex]);

  const startVisit = (npcId: string) => {
    dispatch({ type: 'START_VISIT', npcId, visitId: createId('visit'), seed: Date.now() });
  };
  const returnToRoster = () => dispatch({ type: 'RETURN_TITLE' });

  let screen: React.ReactNode;
  if (state.phase === 'archive') {
    screen = <ArchiveScreen records={state.archive} onClose={() => dispatch({ type: 'CLOSE_ARCHIVE' })} />;
  } else if (state.phase === 'result' && state.activeResult) {
    const resultNpc = getNpc(state.activeResult.npcId);
    screen = resultNpc ? (
      <ResultScreen
        record={state.activeResult}
        npc={resultNpc}
        onAgain={() => startVisit(resultNpc.id)}
        onTitle={() => dispatch({ type: 'RETURN_TITLE' })}
        onArchive={() => dispatch({ type: 'OPEN_ARCHIVE' })}
      />
    ) : null;
  } else if (state.phase === 'first-impression' && state.run && npc) {
    screen = <FirstImpressionScreen npc={npc} run={state.run} onExit={returnToRoster} onToggle={(tagId) => dispatch({ type: 'TOGGLE_APPEARANCE', tagId })} onConfirm={() => dispatch({ type: 'CONFIRM_APPEARANCE' })} />;
  } else if (state.phase === 'investigation' && state.run && npc) {
    screen = (
      <InvestigationScreen
        npc={npc}
        run={state.run}
        onExit={returnToRoster}
        onDialogue={(chapterId, optionId) => dispatch({ type: 'CHOOSE_DIALOGUE', chapterId, optionId })}
        onObserve={(chapterId, observationId) => dispatch({ type: 'OBSERVE', chapterId, observationId })}
        onToggleTag={(tagId) => dispatch({ type: 'TOGGLE_INVESTIGATION_TAG', tagId })}
        onComplete={() => dispatch({ type: 'COMPLETE_CHAPTER' })}
      />
    );
  } else if ((state.phase === 'cutting' || state.phase === 'placement') && state.run?.draft && npc) {
    screen = <AtelierScreen npc={npc} run={state.run} phase={state.phase} dispatch={dispatch} onExit={returnToRoster} />;
  } else {
    screen = <TitleScreen archive={state.archive} onStart={startVisit} onArchive={() => dispatch({ type: 'OPEN_ARCHIVE' })} />;
  }

  return (
    <div className="app-shell">
      {state.phase !== 'title' && (
        <header className="app-bar">
          <div className="app-bar-left">
            <button type="button" className="mini-brand" onClick={returnToRoster} aria-label="返回标签成衣首页">
              <span>标签</span><b>成衣</b>
            </button>
            <button type="button" className="roster-button" onClick={returnToRoster} hidden={state.phase === 'cutting' || state.phase === 'placement'}>← 访客名册</button>
          </div>
          <div className="app-bar-center">{npc ? `${npc.name}${npc.honorific} · ${npc.role}` : '设计师工作手册'}</div>
          <span className={`save-status ${saveFailed ? 'has-error' : ''}`}><i />{saveFailed ? '浏览器存储不可用' : '本地自动存档'}</span>
        </header>
      )}
      {screen}
      {(state.notice || saveFailed) && (
        <div className="notice-toast" role="status">
          <span>{saveFailed ? '当前浏览器无法保存进度，请保持此页面开启。' : state.notice}</span>
          {!saveFailed && <button type="button" onClick={() => dispatch({ type: 'DISMISS_NOTICE' })} aria-label="关闭提示">×</button>}
        </div>
      )}
    </div>
  );
}
