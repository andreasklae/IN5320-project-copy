import React from 'react';
import { Card } from '@dhis2/ui';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import { CustomTooltip } from './CustomTooltip.jsx';

/**
 * Reusable AreaChart component wrapper
 * @param {string} title - Chart title
 * @param {Array} data - Chart data array
 * @param {Array} areas - Array of area configurations: { dataKey, stroke, fill, name }
 * @param {Object} yAxisDomain - Y-axis domain (optional)
 * @param {Object} timelineData - Optional timeline data for tooltip notes
 * @param {boolean} showCustomTooltip - Whether to use custom tooltip with notes
 */
export function ChartArea({ 
  title, 
  data, 
  areas, 
  yAxisDomain,
  timelineData = null,
  showCustomTooltip = false 
}) {
  return (
    <Card style={{ marginBottom: '2rem' }}>
      <div style={{ padding: '1.5rem' }}>
        <h4 style={{ marginTop: 0, marginBottom: '1rem' }}>{title}</h4>
        <ResponsiveContainer width="100%" height={400}>
          <AreaChart data={data}>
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
            {areas.map((area, index) => (
              <Area 
                key={index}
                type="monotone" 
                dataKey={area.dataKey} 
                stroke={area.stroke} 
                fill={area.fill} 
                name={area.name}
                dot={false}
                activeDot={{ r: 4, fill: area.stroke }}
                isAnimationActive={false}
              />
            ))}
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}

