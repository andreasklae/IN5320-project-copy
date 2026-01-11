import React from 'react';

/**
 * Custom tooltip component for Recharts that includes inspection notes
 */
export function CustomTooltip({ active, payload, label, timelineData }) {
  if (active && payload && payload.length) {
    // Use the payload's data directly - it contains the full data point
    const dataPoint = payload[0]?.payload || null;
    // Fallback: try to find by date label or fullDate
    const foundPoint = dataPoint || 
                      (timelineData ? timelineData.find(d => d.date === label) : null) || 
                      (payload[0]?.payload ? (timelineData ? timelineData.find(d => d.fullDate === payload[0].payload.fullDate) : null) : null);
    return (
      <div style={{ 
        backgroundColor: 'white', 
        padding: '10px', 
        border: '1px solid #ccc',
        borderRadius: '4px',
        maxWidth: '300px',
        boxShadow: '0 2px 8px rgba(0,0,0,0.15)',
        zIndex: 1000
      }}>
        <p style={{ margin: '0 0 8px 0', fontWeight: 'bold' }}>{label}</p>
        {payload.map((entry, index) => (
          <p key={index} style={{ margin: '4px 0', color: entry.color }}>
            {entry.name}: {entry.value}
          </p>
        ))}
        {foundPoint?.notes && (
          <div style={{ marginTop: '8px', paddingTop: '8px', borderTop: '1px solid #eee' }}>
            <p style={{ margin: '0 0 4px 0', fontWeight: 'bold', fontSize: '0.875rem' }}>Notes:</p>
            <p style={{ margin: 0, fontSize: '0.875rem', color: '#666' }}>{foundPoint.notes}</p>
          </div>
        )}
      </div>
    );
  }
  return null;
}

