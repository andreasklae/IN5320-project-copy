import React from 'react';
import { Card } from '@dhis2/ui';

/**
 * ResourceCard component for displaying resource information with color-coded status
 * @param {Object} resource - Resource object with label, total, ratioDisplay, status, standard
 * @param {string} resourceKey - Unique key for the resource
 */
export function ResourceCard({ resource, resourceKey }) {
  const getCardStyle = (status) => {
    if (status === 'good') return { 
      backgroundColor: '#f0fdf4', 
      borderLeft: '4px solid #22c55e' 
    };
    if (status === 'warning') return { 
      backgroundColor: '#fffbeb', 
      borderLeft: '4px solid #f59e0b' 
    };
    return { 
      backgroundColor: '#fef2f2', 
      borderLeft: '4px solid #ef4444' 
    };
  };

  return (
    <Card key={resourceKey}>
      <div style={{ 
        padding: '1.5rem',
        ...getCardStyle(resource.status)
      }}>
        <h3 style={{ marginTop: 0, marginBottom: '0.5rem', fontSize: '0.95rem' }}>
          {resource.label}
        </h3>
        <div style={{ fontSize: '2.5rem', fontWeight: 'bold', color: '#1f2937' }}>
          {resource.total}
        </div>
        <div style={{ fontSize: '1.1rem', color: '#4b5563', marginTop: '0.25rem' }}>
          {resource.ratioDisplay}
        </div>
        <div style={{ fontSize: '0.8rem', color: '#666', marginTop: '0.5rem' }}>
          Standard: {resource.standard}
        </div>
      </div>
    </Card>
  );
}

