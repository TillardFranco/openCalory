import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ThemeProvider } from '@/components/theme/theme-provider';
import SettingsPage from '../page';

describe('SettingsPage', () => {
  it('renders ThemeSwitcher, BackupPanel, and privacy sections', () => {
    render(
      <ThemeProvider>
        <SettingsPage />
      </ThemeProvider>
    );

    expect(screen.getByText('Ajustes y preferencias')).toBeInTheDocument();
    expect(screen.getByText("Tema y apariencia")).toBeInTheDocument();
    expect(screen.getByText("Objetivos y gasto energético")).toBeInTheDocument();
    expect(screen.getByText("Copias de seguridad y restauración")).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Exportar copia de seguridad/i })).toBeInTheDocument();
    expect(screen.getByText(/seguimiento de calorías/i)).toBeInTheDocument();
    expect(screen.getByText(/almacenamiento sin conexión y privacidad/i)).toBeInTheDocument();
  });
});
