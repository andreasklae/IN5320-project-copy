import React from 'react';
import { Button, IconChevronDown24, IconChevronUp24 } from '@dhis2/ui';

/**
 * Collapsible section wrapper for chart groups
 * @param {boolean} isOpen - Whether the section is currently open
 * @param {Function} onToggle - Function to toggle open/closed state
 * @param {string} label - Label for the toggle button
 * @param {React.ReactNode} children - Content to show when open
 */
export function CollapsibleChartSection({ isOpen, onToggle, label, children }) {
  return (
    <>
      <div style={{ marginTop: '2rem', marginBottom: '1rem' }}>
        <div style={{ 
          display: 'flex', 
          justifyContent: 'center'
        }}>
          <Button 
            onClick={onToggle}
            icon={isOpen ? <IconChevronUp24 /> : <IconChevronDown24 />}
          >
            {isOpen ? 'Hide' : 'Show'} {label}
          </Button>
        </div>
      </div>

      {isOpen && children}
    </>
  );
}

