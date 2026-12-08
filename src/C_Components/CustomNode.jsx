import React from 'react';
import { Handle, Position } from '@xyflow/react';
import { LABEL_2F1F, ENTREE_FLUX_1, ENTREE_FLUX_2 } from '../Y_BILAN/SEPARATEURS/2F1F/SEP2F1F_calculs';

const FURNACE_LABELS = ['RK+SCC', 'GF', 'FB'];

// Repère « 1 » / « 2 » à côté des deux entrées du nœud 2f to 1f
const repereEntree = (top) => ({
  position: 'absolute',
  left: 6,
  top,
  transform: 'translateY(-50%)',
  fontSize: 9,
  fontWeight: 700,
  color: '#1a3a6b',
  pointerEvents: 'none',
});

const CustomNode = ({ data }) => {
  const isFurnace = FURNACE_LABELS.includes(data.label);
  const isStack = data.label === 'STACK';
  // Seul nœud à deux entrées (in1, in2) et une sortie : réunion des fumées de deux lignes
  const isMerge = data.label === LABEL_2F1F;

  return (
    <>
      {/* Line name above furnace nodes */}
      {isFurnace && data.lineName && (
        <div style={{
          position: 'absolute',
          top: -18,
          left: '50%',
          transform: 'translateX(-50%)',
          whiteSpace: 'nowrap',
          fontSize: 10,
          fontWeight: 600,
          color: '#1a3a6b',
          background: 'rgba(255,255,255,0.9)',
          borderRadius: 3,
          padding: '1px 6px',
          border: '1px solid #c5d5ea',
        }}>
          {data.lineName}
        </div>
      )}

      {isMerge ? (
        <>
          <Handle type="target" position={Position.Left} id={ENTREE_FLUX_1} style={{ top: '28%' }} />
          <Handle type="target" position={Position.Left} id={ENTREE_FLUX_2} style={{ top: '72%' }} />
          <span style={repereEntree('28%')}>1</span>
          <span style={repereEntree('72%')}>2</span>
          <div style={{ padding: '8px 0' }}>{data.label}</div>
        </>
      ) : (
        <>
          {!isFurnace && <Handle type="target" position={Position.Left} />}
          {data.label}
        </>
      )}
      {!isStack && <Handle type="source" position={Position.Right} />}
    </>
  );
};

export default React.memo(CustomNode);
