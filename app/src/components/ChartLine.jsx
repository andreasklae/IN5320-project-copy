import React from 'react';
import { Card } from '@dhis2/ui';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import { CustomTooltip } from './CustomTooltip.jsx';

/**
 * Reusable LineChart component wrapper
 * @param {string} title - Chart title
 * @param {Array} data - Chart data array
 * @param {Array} lines - Array of line configurations: { dataKey, stroke, name, showReferenceLine?, referenceValue?, referenceName? }
 * @param {Object} yAxisDomain - Y-axis domain (e.g., [0, 5] or [0, 'dataMax + 50'])
 * @param {Object} timelineData - Optional timeline data for tooltip notes
 * @param {boolean} showCustomTooltip - Whether to use custom tooltip with notes
 */
export function ChartLine({ 
  title, 
  data, 
  lines, 
  yAxisDomain,
  timelineData = null,
  showCustomTooltip = false 
}) {
  return (
    <Card style={{ marginBottom: '2rem' }}>
      <div style={{ padding: '1.5rem' }}>
        <h4 style={{ marginTop: 0, marginBottom: '1rem' }}>{title}</h4>
        <ResponsiveContainer width="100%" height={400}>
          <LineChart data={data}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis 
              dataKey="date" 
              angle={-45}
              textAnchor="end"
              height={80}
              interval="preserveStartEnd"
            />
            <YAxis domain={yAxisDomain} />
            <Tooltip 
              content={showCustomTooltip ? 
                (props) => <CustomTooltip {...props} timelineData={timelineData} /> : 
                undefined
              }
              cursor={{ stroke: '#888', strokeWidth: 1, strokeDasharray: '3 3' }}
              allowEscapeViewBox={{ x: true, y: true }}
            />
            <Legend />
            {lines.map((line, index) => {
              // Handle function dataKey for reference lines
              if (typeof line.dataKey === 'function') {
                return (
                  <Line 
                    key={index}
                    type="monotone" 
                    dataKey={line.dataKey}
                    stroke={line.stroke || "#ef4444"} 
                    strokeWidth={2}
                    strokeDasharray={line.strokeDasharray || "5 5"}
                    dot={false}
                    name={line.name || 'Reference'}
                  />
                );
              }
              return (
                <Line 
                  key={index}
                  type="monotone" 
                  dataKey={line.dataKey}
                  stroke={line.stroke} 
                  strokeWidth={2}
                  dot={false}
                  activeDot={{ r: 4, fill: line.stroke }}
                  name={line.name}
                  isAnimationActive={false}
                />
              );
            })}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}

