import React, { useState } from 'react';
import { MemoryCapsule } from '../../types';
import {
  Clock,
  BookOpen,
  Flame,
  Sun,
  Coins,
  Palette,
  HeartPulse,
  Shield,
  Edit3,
  Check,
  Calendar
} from 'lucide-react';

interface MemoryCapsulesListProps {
  capsules: MemoryCapsule[];
  onSaveNote: (capsuleId: string, note: string) => void;
  soundEnabled: boolean;
}

export const MemoryCapsulesList: React.FC<MemoryCapsulesListProps> = ({
  capsules,
  onSaveNote
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [noteText, setNoteText] = useState<string>('');

  const getCategoryIcon = (category: string) => {
    switch (category) {
      case 'education':
        return BookOpen;
      case 'fitness':
        return Flame;
      case 'faith':
        return Sun;
      case 'career':
        return Coins;
      case 'creativity':
        return Palette;
      case 'health':
        return HeartPulse;
      default:
        return Shield;
    }
  };

  const handleStartEdit = (capsule: MemoryCapsule) => {
    setEditingId(capsule.id);
    setNoteText(capsule.userNote || '');
  };

  const handleSave = (id: string) => {
    onSaveNote(id, noteText);
    setEditingId(null);
  };

  if (capsules.length === 0) {
    return (
      <div className="p-8 text-center bg-[#121216] rounded-[2px] border border-[#24242C] space-y-3">
        <Clock className="w-7 h-7 text-[#71717A] mx-auto" />
        <h4 className="text-sm font-mono font-bold text-[#FAFAFA] uppercase tracking-wider">
          No Memory Capsules Recorded
        </h4>
        <p className="text-xs text-[#A1A1AA] max-w-md mx-auto leading-relaxed">
          Memory Capsules are archived whenever a major branch expands. Unlock your first milestone to record your progression marker.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-mono font-bold text-[#FAFAFA] uppercase tracking-wider tabular-nums">
            Memory Capsules Archive ({capsules.length})
          </h3>
          <p className="text-xs text-[#A1A1AA] mt-0.5">
            Recorded timestamps of each milestone expansion across your Legacy Tree.
          </p>
        </div>
      </div>

      <div className="space-y-3">
        {capsules.map(capsule => {
          const Icon = getCategoryIcon(capsule.category);
          const isEditing = editingId === capsule.id;

          return (
            <div
              key={capsule.id}
              className="p-4 bg-[#121216] rounded-[2px] border border-[#24242C] hover:border-[#383844] transition-colors space-y-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-[2px] bg-[#0B0B0E] border border-[#24242C] text-[#DC2626] flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-sm font-bold text-[#FAFAFA] tracking-tight">
                      {capsule.milestoneTitle}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono tabular-nums text-[#71717A] mt-0.5">
                      <span className="text-[#A1A1AA]">{capsule.branchName}</span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="w-3 h-3" />
                        {capsule.date}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>Level {capsule.level}</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#DC2626] font-semibold">{capsule.rank}</span>
                    </div>
                  </div>
                </div>

                {!isEditing && (
                  <button
                    type="button"
                    onClick={() => handleStartEdit(capsule)}
                    className="p-2 min-w-[36px] min-h-[36px] flex items-center justify-center rounded-[2px] border border-transparent hover:border-[#383844] text-[#71717A] hover:text-[#FAFAFA] transition-colors cursor-pointer"
                    title="Add Operator Note"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="p-3 bg-[#08080A] rounded-[2px] border border-[#24242C] text-xs text-[#D4D4D8] leading-relaxed">
                &ldquo;{capsule.reflection}&rdquo;
              </div>

              {isEditing ? (
                <div className="space-y-2 pt-1">
                  <textarea
                    value={noteText}
                    onChange={(e) => setNoteText(e.target.value)}
                    placeholder="Record a personal note on what this milestone meant..."
                    className="w-full h-20 bg-[#08080A] border border-[#24242C] rounded-[2px] p-2.5 text-xs text-[#FAFAFA] placeholder-[#71717A] focus:outline-none focus:border-[#DC2626] resize-none font-mono"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="px-3 py-1.5 text-xs font-mono text-[#A1A1AA] hover:text-[#FAFAFA] cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSave(capsule.id)}
                      className="px-3.5 py-1.5 bg-[#DC2626] hover:bg-[#B91C1C] text-white rounded-[2px] text-xs font-mono font-bold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Save Note</span>
                    </button>
                  </div>
                </div>
              ) : capsule.userNote ? (
                <div className="text-xs text-[#D4D4D8] bg-[#0B0B0E] p-2.5 rounded-[2px] border border-[#24242C] font-mono">
                  <span className="text-[#71717A] font-semibold mr-1.5 uppercase">Note:</span>
                  {capsule.userNote}
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
};
