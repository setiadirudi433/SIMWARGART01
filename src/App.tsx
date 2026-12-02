/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LoginView } from './components/LoginView';
import { Layout } from './components/Layout';
import { DashboardView } from './components/DashboardView';
import { ResidentsView } from './components/ResidentsView';
import { HouseholdsView } from './components/HouseholdsView';
import { LineageView } from './components/LineageView';
import { EconomicsView } from './components/EconomicsView';
import { EventsView } from './components/EventsView';
import { AssistanceView } from './components/AssistanceView';
import { LettersView } from './components/LettersView';
import { SettingsView } from './components/SettingsView';
import type { NavTab } from './types';

const MainShell: React.FC = () => {
  const { firebaseUser, profile, loading } = useAuth();
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [selectedResidentId, setSelectedResidentId] = useState<number | null>(
    null
  );
  const [lineageFocusId, setLineageFocusId] = useState<number | null>(null);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="text-sm text-slate-600">
          Memuat SIM-WARGA RT.01 RW.02...
        </div>
      </div>
    );
  }

  if (!firebaseUser || !profile || !profile.isActive || profile.role === 'pending') {
    return <LoginView />;
  }

  const openResidentProfile = (residentId: number) => {
    setSelectedResidentId(residentId);
    setActiveTab('residents');
  };

  const openLineageForResident = (residentId: number) => {
    setLineageFocusId(residentId);
    setActiveTab('lineage');
  };

  return (
    <Layout
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      primaryActionLabel={activeTab === 'dashboard' ? 'Data Warga' : undefined}
      onPrimaryAction={
        activeTab === 'dashboard'
          ? () => setActiveTab('residents')
          : undefined
      }
    >
      {activeTab === 'dashboard' && <DashboardView onNavigate={setActiveTab} />}
      {activeTab === 'residents' && (
        <ResidentsView
          initialResidentId={selectedResidentId}
          onClearInitialResident={() => setSelectedResidentId(null)}
          onOpenLineage={openLineageForResident}
        />
      )}
      {activeTab === 'households' && (
        <HouseholdsView onOpenResident={openResidentProfile} />
      )}
      {activeTab === 'lineage' && (
        <LineageView
          initialFocusId={lineageFocusId}
          onOpenResident={openResidentProfile}
        />
      )}
      {activeTab === 'economics' && <EconomicsView />}
      {activeTab === 'events' && <EventsView />}
      {activeTab === 'assistance' && <AssistanceView />}
      {activeTab === 'letters' && <LettersView />}
      {activeTab === 'settings' && <SettingsView />}
    </Layout>
  );
};

export default function App() {
  return (
    <AuthProvider>
      <MainShell />
    </AuthProvider>
  );
}
