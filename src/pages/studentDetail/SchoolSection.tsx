import React from 'react';
import type { StudentDetailExtra, CounselingRecord } from '../../types';
import type { ProgramRecord } from '../../constants/program';
import { RESOURCE_CATEGORIES, formatAmount, type ResourceRecord } from '../../constants/resource';
import { RELATION_OPTIONS } from '../../constants/counseling';
import {
  WEEKDAYS,
  SCHOOL_ATTENDANCE_OPTIONS, SCHOOL_DISCIPLINARY_OPTIONS, SCHOOL_PEER_RELATION_OPTIONS, SCHOOL_ACADEMIC_OPTIONS,
  ASSESS_AFTER_SCHOOL_OPTIONS, ASSESS_HOME_ALONE_COMPANION_OPTIONS,
} from '../../constants/student';
import { saveAttachment, openAttachment } from '../../lib/storage';
import { cardS, inputS, thL, tdL, grayBoxS, CardTitle, CardEditButton, UpdatedBadge, FileUploadField } from './common';

// ─── 학교 생활 탭 전용 스타일 ──────────────────────────────────────────────────

const textareaS: React.CSSProperties = { ...inputS, width: '100%', minHeight: 40, resize: 'vertical', lineHeight: 1.4, fontSize: 10.5 };
const inputGrayS: React.CSSProperties = { ...inputS, padding: '5px 12px', fontSize: 11, borderRadius: 8 };

// 클릭해서 선택/해제하는 단일선택 체크그룹 (출결/징계여부/교우관계/학업성취도 등에서 재사용)
const SingleCheckGroup: React.FC<{ options: string[]; value: string; editable: boolean; onChange: (v: string) => void }> = ({ options, value, editable, onChange }) => (
  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
    {options.map(opt => (
      <label key={opt} style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 10, whiteSpace: 'nowrap', cursor: editable ? 'pointer' : 'default' }}>
        <input type="checkbox" readOnly={!editable} tabIndex={editable ? 0 : -1}
          checked={value === opt} onChange={() => editable && onChange(value === opt ? '' : opt)}
          style={{ accentColor: 'var(--primary)', pointerEvents: editable ? 'auto' : 'none' }} />
        {opt}
      </label>
    ))}
  </div>
);

// ─── 학교 및 지역서비스 영역 ──────────────────────────────────────────────────

interface SchoolRegionServiceCardProps {
  counseling: CounselingRecord[];
  programs: ProgramRecord[];
  resources: ResourceRecord[];
  studentId: string | null;
  /** 제목 옆 + 버튼. 없으면 버튼을 숨긴다 */
  onAddCounseling?: () => void;
  onAddResource?: () => void;
}

/** 소제목 + (선택) 추가 버튼 */
const SubTitle: React.FC<{ children: React.ReactNode; extra?: React.ReactNode; onAdd?: () => void }> = ({ children, extra, onAdd }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
    <span style={{ fontSize: 11, fontWeight: 700 }}>{children}</span>
    {extra}
    {onAdd && (
      <button onClick={onAdd} title="추가"
        style={{ width: 20, height: 20, lineHeight: 1, borderRadius: 6, border: '1px solid var(--border)', background: 'var(--surface-th)',
          color: 'var(--primary)', fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit',
          display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
        +
      </button>
    )}
  </div>
);

export const SchoolRegionServiceCard: React.FC<SchoolRegionServiceCardProps> = ({ counseling, programs, resources, studentId, onAddCounseling, onAddResource }) => (
  <div style={{ ...cardS, gridColumn: '1 / -1' }}>
    <CardTitle>학교 및 지역서비스 영역</CardTitle>

    <div style={{ display: 'grid', gridTemplateColumns: '1fr 0.75fr 1fr', gap: 16 }}>
      <div>
        <SubTitle onAdd={onAddCounseling}>상담 내역</SubTitle>
        {counseling.length === 0 ? <div style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>등록된 상담 기록이 없습니다.</div> : (
          <table style={{ borderCollapse: 'collapse', width: '100%', tableLayout: 'fixed' }}>
            <colgroup>
              <col style={{ width: 68 }} /><col style={{ width: 34 }} /><col style={{ width: 96 }} /><col />
            </colgroup>
            <thead>
              <tr><th style={thL}>날짜</th><th style={thL}>관계</th><th style={thL}>상담유형</th><th style={thL}>내용</th></tr>
            </thead>
            <tbody>
              {counseling.sort((a, b) => b.date.localeCompare(a.date)).map(c => (
                <tr key={c.id}>
                  <td style={{ ...tdL, whiteSpace: 'nowrap' }}>{c.date.replace(/^20/, '')}</td>
                  <td style={tdL}>{c.relations?.map(r => RELATION_OPTIONS.find(o => o.key === r)?.short || r).join(',') || '—'}</td>
                  <td style={tdL}>{c.counselingType || '—'}</td>
                  <td style={{ ...tdL, textAlign: 'left' }}>{c.content || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div style={{ borderLeft: '1px solid var(--border)', paddingLeft: 16 }}>
        <SubTitle>교내 프로그램</SubTitle>
        {programs.length === 0 ? <div style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>참여 중인 교내 프로그램이 없습니다.</div> : (
          <table style={{ borderCollapse: 'collapse', width: '100%', tableLayout: 'fixed' }}>
            <colgroup>
              <col style={{ width: 42 }} /><col /><col style={{ width: 70 }} /><col style={{ width: 60 }} />
            </colgroup>
            <thead><tr><th style={thL}>날짜</th><th style={thL}>프로그램 명</th><th style={thL}>횟수</th><th style={thL}>비고</th></tr></thead>
            <tbody>
              {programs.slice().sort((a, b) => b.year.localeCompare(a.year)).map(p => {
                const total = (p.sessionDates || []).filter(Boolean).length;
                const attended = (p.attendance?.[studentId ?? ''] || []).filter(Boolean).length;
                return (
                  <tr key={p.id}>
                    <td style={tdL}>{p.year}</td>
                    <td style={tdL}>{p.name}</td>
                    <td style={tdL}>{total}강/{attended}회</td>
                    <td style={tdL}>{p.division || '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      <div style={{ borderLeft: '1px solid var(--border)', paddingLeft: 16 }}>
        <SubTitle onAdd={onAddResource}
          extra={<span style={{ fontWeight: 400, fontSize: 9, color: 'var(--text-muted)' }}>(기관연계·장학금·긴급지원금 등)</span>}>
          외부 연계
        </SubTitle>
        {resources.length === 0 ? <div style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>등록된 외부 연계 내역이 없습니다.</div> : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ borderCollapse: 'collapse', width: '100%', tableLayout: 'fixed' }}>
              <colgroup>
                <col style={{ width: 70 }} /><col style={{ width: 46 }} /><col /><col style={{ width: 99 }} /><col style={{ width: 85 }} />
              </colgroup>
              <thead><tr><th style={thL}>신청일</th><th style={thL}>구분</th><th style={thL}>연계내용</th><th style={thL}>금액</th><th style={thL}>비고</th></tr></thead>
              <tbody>
                {resources.slice().sort((a, b) => b.appliedDate.localeCompare(a.appliedDate)).map(r => (
                  <tr key={r.id}>
                    <td style={tdL}>{r.appliedDate || '—'}</td>
                    <td style={tdL}>{RESOURCE_CATEGORIES.find(c => c.id === r.categoryId)?.label || '—'}</td>
                    <td style={{ ...tdL, textAlign: 'left', padding: '4px 6px 4px 10px' }}>
                      {r.orgName && <div style={{ fontSize: 9, color: 'var(--text-muted)' }}>{r.orgName}</div>}
                      <div>{r.content || '—'}</div>
                    </td>
                    <td style={tdL}>{formatAmount(r.amount) || '—'}</td>
                    <td style={tdL}>{r.note || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  </div>
);

// ─── 학교 생활 ────────────────────────────────────────────────────────────────

interface SchoolLifeCardProps {
  detail: StudentDetailExtra;
  editMode: boolean;
  setDetail: <K extends keyof StudentDetailExtra>(key: K, value: StudentDetailExtra[K]) => void;
  onToggleEdit?: () => void; // 연필 버튼 (입력은 바로 저장되므로 완료만)
}

export const SchoolLifeCard: React.FC<SchoolLifeCardProps> = ({ detail, editMode, setDetail, onToggleEdit }) => (
  <div style={{ ...cardS, gridColumn: '1 / -1' }}>
    <CardTitle right={onToggleEdit && <CardEditButton editing={editMode} onEdit={onToggleEdit} onDone={onToggleEdit} />}>학교 생활</CardTitle>

    <div style={{ display: 'grid', gridTemplateColumns: '1fr 0.75fr 1fr', gap: 16 }}>
      {/* 왼쪽: 출결/징계/학업성취도 | 교우관계/친한친구, 아래 학교생활 만족도 */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'grid', gridTemplateColumns: '7fr 4.5fr', gap: 10 }}>
          <div style={{ border: '1px solid var(--border)', borderRadius: 10, padding: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <div>
                <div style={{ fontSize: 10, fontWeight: 700, marginBottom: 4 }}>출결</div>
                <SingleCheckGroup options={SCHOOL_ATTENDANCE_OPTIONS} value={detail.schoolAttendance} editable={editMode}
                  onChange={v => setDetail('schoolAttendance', v as StudentDetailExtra['schoolAttendance'])} />
              </div>
              <div>
                <div style={{ fontSize: 10, fontWeight: 700, marginBottom: 4 }}>징계여부</div>
                <SingleCheckGroup options={SCHOOL_DISCIPLINARY_OPTIONS} value={detail.schoolDisciplinary} editable={editMode}
                  onChange={v => setDetail('schoolDisciplinary', v as StudentDetailExtra['schoolDisciplinary'])} />
              </div>
            </div>
            <div>
              <div style={{ fontSize: 10, fontWeight: 700, marginBottom: 4 }}>학업성취도 <span style={{ fontWeight: 400, fontSize: 9, color: 'var(--text-muted)' }}>(학생기준)</span></div>
              <SingleCheckGroup options={SCHOOL_ACADEMIC_OPTIONS} value={detail.schoolAcademicAchievement} editable={editMode}
                onChange={v => setDetail('schoolAcademicAchievement', v as StudentDetailExtra['schoolAcademicAchievement'])} />
            </div>
          </div>

          <div style={{ border: '1px solid var(--border)', borderRadius: 10, padding: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div>
              <div style={{ fontSize: 10, fontWeight: 700, marginBottom: 4 }}>교우관계</div>
              <SingleCheckGroup options={SCHOOL_PEER_RELATION_OPTIONS} value={detail.schoolPeerRelation} editable={editMode}
                onChange={v => setDetail('schoolPeerRelation', v as StudentDetailExtra['schoolPeerRelation'])} />
            </div>
            <div>
              <div style={{ fontSize: 10, fontWeight: 700, marginBottom: 4 }}>친한친구</div>
              {editMode ? (
                <input value={detail.closeFriends} onChange={e => setDetail('closeFriends', e.target.value)} style={{ ...inputGrayS, width: '100%', boxSizing: 'border-box' }} />
              ) : (
                <div style={{ ...grayBoxS, padding: '5px 12px' }}>{detail.closeFriends || '—'}</div>
              )}
            </div>
          </div>
        </div>

        <div style={{ border: '1px solid var(--border)', borderRadius: 10, padding: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
            <span style={{ fontSize: 10, fontWeight: 700 }}>학교생활 만족도 <span style={{ fontWeight: 400, fontSize: 9, color: 'var(--text-muted)' }}>(10점 만점)</span></span>
            <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--primary)' }}>· {detail.schoolLifeSatisfaction}</span>
          </div>
          <input type="range" min={0} max={10} step={1} value={detail.schoolLifeSatisfaction} disabled={!editMode}
            onChange={e => setDetail('schoolLifeSatisfaction', Number(e.target.value))}
            style={{ width: '100%', accentColor: 'var(--primary)' }} />
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 6 }}>
            <span style={{ fontSize: 9, color: 'var(--text-muted)', flexShrink: 0 }}>이유</span>
            {editMode ? (
              <input value={detail.schoolLifeSatisfactionReason} onChange={e => setDetail('schoolLifeSatisfactionReason', e.target.value)} style={{ ...inputGrayS, flex: 1, boxSizing: 'border-box' }} />
            ) : (
              <div style={{ ...grayBoxS, flex: 1, padding: '5px 12px' }}>{detail.schoolLifeSatisfactionReason || '—'}</div>
            )}
          </div>
        </div>
      </div>

      {/* 중간: 참여 희망 프로그램/장래희망/취미특기/방과후 활동 */}
      <div style={{ borderLeft: '1px solid var(--border)', paddingLeft: 16, display: 'flex', flexDirection: 'column', gap: 4 }}>
        <div>
          <div style={{ fontSize: 10, fontWeight: 700, marginBottom: 4 }}>참여 희망 프로그램 <span style={{ fontWeight: 400, fontSize: 9, color: 'var(--text-muted)' }}>(배우고 싶은 것)</span></div>
          <div style={{ display: 'flex', gap: 8 }}>
            {([['desiredProgram1', '1'], ['desiredProgram2', '2'], ['desiredProgram3', '3']] as const).map(([key, num]) => (
              <div key={key} style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 4 }}>
                <span style={{ fontSize: 9, color: 'var(--text-muted)', flexShrink: 0 }}>{num}</span>
                {editMode ? (
                  <input value={detail[key]} onChange={e => setDetail(key, e.target.value)} style={{ ...inputGrayS, flex: 1, minWidth: 0, boxSizing: 'border-box', fontSize: 9.5, padding: '4px 8px' }} />
                ) : (
                  <div style={{ ...grayBoxS, flex: 1, minWidth: 0, padding: '4px 8px', fontSize: 9.5 }}>{detail[key] || '—'}</div>
                )}
              </div>
            ))}
          </div>
        </div>

        <div style={{ display: 'flex', gap: 10, marginTop: 6 }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 10, fontWeight: 700, marginBottom: 4 }}>장래희망</div>
            {editMode ? (
              <input value={detail.futureGoal} onChange={e => setDetail('futureGoal', e.target.value)} style={{ ...inputGrayS, width: '100%', boxSizing: 'border-box' }} />
            ) : (
              <div style={{ ...grayBoxS, padding: '5px 12px' }}>{detail.futureGoal || '—'}</div>
            )}
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 10, fontWeight: 700, marginBottom: 4 }}>취미·특기</div>
            {editMode ? (
              <input value={detail.hobby} onChange={e => setDetail('hobby', e.target.value)} style={{ ...inputGrayS, width: '100%', boxSizing: 'border-box' }} />
            ) : (
              <div style={{ ...grayBoxS, padding: '5px 12px' }}>{detail.hobby || '—'}</div>
            )}
          </div>
        </div>

        <div style={{ marginTop: 6 }}>
          <div style={{ fontSize: 10, fontWeight: 700, marginBottom: 4 }}>방과후 활동(보호)</div>
          <div style={{ display: 'flex', gap: 10 }}>
            {([
              { label: '1순위', typeKey: 'afterSchool1Type' as const, detailKey: 'afterSchool1Detail' as const, daysKey: 'afterSchool1Days' as const },
              { label: '2순위', typeKey: 'afterSchool2Type' as const, detailKey: 'afterSchool2Detail' as const, daysKey: 'afterSchool2Days' as const },
              { label: '3순위', typeKey: 'afterSchool3Type' as const, detailKey: 'afterSchool3Detail' as const, daysKey: 'afterSchool3Days' as const },
            ]).map(({ label, typeKey, detailKey, daysKey }) => {
              const type = detail[typeKey];
              const isHome = type === '자택';
              return (
                <div key={typeKey} style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                    <span style={{ fontSize: 9, color: 'var(--text-muted)', flexShrink: 0 }}>{label}</span>
                    {editMode ? (
                      <select value={type} onChange={e => setDetail(typeKey, e.target.value)} style={{ ...inputS, flex: 1, minWidth: 0, fontSize: 9.5, padding: '3px 4px' }}>
                        <option value="">선택</option>
                        {ASSESS_AFTER_SCHOOL_OPTIONS.map(o => <option key={o} value={o}>{o}</option>)}
                      </select>
                    ) : (
                      <span style={{ fontSize: 9.5, fontWeight: 700 }}>{type || '—'}</span>
                    )}
                  </div>
                  {isHome ? (
                    editMode ? (
                      <select value={detail[detailKey]} onChange={e => setDetail(detailKey, e.target.value)} style={{ ...inputGrayS, fontSize: 9, padding: '4px 6px' }}>
                        <option value="">동반자 선택</option>
                        {ASSESS_HOME_ALONE_COMPANION_OPTIONS.map(o => <option key={o} value={o}>{o}</option>)}
                      </select>
                    ) : (
                      <div style={{ ...grayBoxS, padding: '4px 6px', fontSize: 9 }}>동반자: {detail[detailKey] || '—'}</div>
                    )
                  ) : (
                    editMode ? (
                      <input value={detail[detailKey]} onChange={e => setDetail(detailKey, e.target.value)} placeholder="기관명 입력" style={{ ...inputGrayS, fontSize: 9, padding: '4px 6px', boxSizing: 'border-box' }} />
                    ) : (
                      <div style={{ ...grayBoxS, padding: '4px 6px', fontSize: 9 }}>{detail[detailKey] || '—'}</div>
                    )
                  )}
                  {/* 이용 요일: 눌러서 켜고 끈다. 수정 모드가 아니면 고른 요일만 진하게 */}
                  <div style={{ display: 'flex', gap: 3 }}>
                    {WEEKDAYS.map(d => {
                      const days = detail[daysKey] ?? [];
                      const on = days.includes(d);
                      return (
                        <button key={d} type="button" disabled={!editMode}
                          onClick={() => setDetail(daysKey, on ? days.filter(x => x !== d) : WEEKDAYS.filter(x => x === d || days.includes(x)))}
                          style={{ flex: 1, padding: '2px 0', fontSize: 9, fontFamily: 'inherit', borderRadius: 5, cursor: editMode ? 'pointer' : 'default',
                            border: `1px solid ${on ? 'var(--primary)' : 'var(--border)'}`, background: on ? 'var(--primary-tint)' : 'var(--surface)',
                            color: on ? 'var(--primary)' : 'var(--text-muted)', fontWeight: on ? 700 : 400 }}>
                          {d}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* 오른쪽: 첨부파일 - 의견 두 칸은 가족 영역으로 옮겼다 */}
      <div style={{ borderLeft: '1px solid var(--border)', paddingLeft: 16, display: 'flex', flexDirection: 'column', gap: 4 }}>
        <div style={{ fontSize: 11, fontWeight: 700, marginBottom: 4 }}>첨부파일</div>
        <FileUploadField files={detail.schoolAttachments ?? []} editable={editMode}
          onAdd={async file => {
            const saved = await saveAttachment(file.path);
            if (!saved) return;
            setDetail('schoolAttachments', [...(detail.schoolAttachments ?? []), { id: `file-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, name: saved.name, storedPath: saved.storedPath }]);
          }}
          onRemove={id => setDetail('schoolAttachments', (detail.schoolAttachments ?? []).filter(f => f.id !== id))}
          onOpen={f => openAttachment(f.storedPath)} />
      </div>
    </div>
  </div>
);
