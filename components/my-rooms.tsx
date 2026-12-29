import { useEffect, useState, useRef } from "react";
import { recoverRooms, roomRequest } from "@/lib/client";
import {
  savedRooms,
  reconcileRooms,
  openSavedRoom,
  hideRoom,
  deleteSavedRoom,
  SavedRoom,
  RoomStatus,
} from "@/lib/my-rooms";
import { View, RoomEdit } from "@/lib/game";
import { Button as B } from "./ui/button";
import { PhotoEditor } from "./portrait";
import {
  Camera,
  ChevronUp,
  ChevronDown,
  GripVertical,
  HelpCircle,
  Plus,
  Trash2,
} from "lucide-react";

const statuses: { key: RoomStatus; label: string }[] = [
  { key: "voting", label: "투표 중" },
  { key: "waiting", label: "시상 대기 중" },
  { key: "live", label: "시상 진행 중" },
  { key: "finished", label: "종료됨" },
];

export default function MyRooms() {
  const [rooms, setRooms] = useState<SavedRoom[]>([]);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<{ room: SavedRoom; view: View }>();
  const [busy, setBusy] = useState(false);
  const refreshVersion = useRef(0);
  async function refresh() {
    const version = ++refreshVersion.current;
    try {
      const { records, verifiedScopes } = await recoverRooms();
      if (version === refreshVersion.current)
        setRooms(reconcileRooms(records, verifiedScopes));
    } catch {
      if (version === refreshVersion.current)
        setError("시상식 목록을 새로 불러오지 못했습니다.");
    }
  }
  useEffect(() => {
    setRooms(savedRooms());
    void refresh();
    const timer = window.setInterval(() => void refresh(), 15000);
    const onFocus = () => void refresh();
    window.addEventListener("focus", onFocus);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", onFocus);
      refreshVersion.current++;
    };
  }, []);
  async function edit(room: SavedRoom) {
    setBusy(true);
    setError("");
    try {
      setEditing({ room, view: await roomRequest(room, "read") });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function remove(room: SavedRoom) {
    const message = room.host
      ? "이 시상식을 삭제하면 모든 참가자의 링크가 무효화되고 결과도 삭제됩니다. 계속할까요?"
      : "내 목록에서만 제거할까요? 개인 링크로 재입장할 수 있습니다.";
    if (!confirm(message)) return;
    setBusy(true);
    setError("");
    refreshVersion.current++;
    try {
      if (room.host) {
        await roomRequest(room, "delete");
        deleteSavedRoom(room.id);
      } else hideRoom(room);
      refreshVersion.current++;
      setRooms(savedRooms());
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <h2>내 시상식</h2>
      {error && <p role="alert">{error}</p>}
      <div className="flex justify-end">
        <B variant="ghost" className="h-9" onClick={() => refresh()}>
          새로고침
        </B>
      </div>
      {[true, false].map((host) => {
        const items = rooms.filter((room) => room.host === host);
        return (
          <div className="myRoomGroup" key={String(host)}>
            <h3>
              {host ? "내가 만든 시상식" : "초대받은 시상식"}{" "}
              <span>{items.length}</span>
            </h3>
            {!items.length && (
              <p>아직 {host ? "만든" : "초대받은"} 시상식이 없어요.</p>
            )}
            {statuses.map((status) => {
              const section = items.filter(
                (room) => (room.status || "voting") === status.key,
              );
              return (
                section.length > 0 && (
                  <div className="roomStatusGroup" key={status.key}>
                    <div className={"roomStatus " + status.key}>
                      {status.label} <span>{section.length}</span>
                    </div>
                    {section.map((room) => (
                      <div className="roomListItem" key={room.id + room.scope}>
                        <button
                          className="myRoomCard"
                          onClick={() => openSavedRoom(room)}
                        >
                          <strong>{room.title}</strong>
                          <small>
                            {room.name} 님 · {host ? "주최자" : "참가자"}
                          </small>
                          <span aria-hidden>→</span>
                        </button>
                        <div className="roomActions">
                          {host && (
                            <B
                              variant="ghost"
                              className="h-8 px-2"
                              disabled={busy}
                              onClick={() => edit(room)}
                              aria-label={room.title + " 수정"}
                            >
                              수정
                            </B>
                          )}
                          <B
                            variant="ghost"
                            className="h-8 px-2 text-red-300"
                            disabled={busy}
                            onClick={() => remove(room)}
                            aria-label={
                              room.title + (host ? " 삭제" : " 목록에서 제거")
                            }
                          >
                            {host ? "삭제" : "목록에서 제거"}
                          </B>
                        </div>
                      </div>
                    ))}
                  </div>
                )
              );
            })}
          </div>
        );
      })}
      <B asChild>
        <a href="/?page=create">새 시상식 만들기</a>
      </B>
      <p className="text-xs">
        이 브라우저에 참여 기록이 저장됩니다. 브라우저 데이터 삭제나 다른
        기기에서는 개인 링크로 다시 입장해야 합니다.
      </p>
      {editing && (
        <RoomEditor
          view={editing.view}
          close={() => setEditing(undefined)}
          savePhoto={async (index, image) => {
            const next = await roomRequest(editing.room, "photo", {
              index,
              image,
            });
            setEditing((current) =>
              current ? { ...current, view: next } : current,
            );
          }}
          save={async (data) => {
            await roomRequest(editing.room, "edit", data);
            setEditing(undefined);
            await refresh();
          }}
        />
      )}
    </>
  );
}

function RoomEditor({
  view,
  close,
  save,
  savePhoto,
}: {
  view: View;
  close: () => void;
  save: (edit: RoomEdit) => Promise<void>;
  savePhoto: (index: number, image: string) => Promise<void>;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [title, T] = useState(view.title),
    [notice, N] = useState(view.notice),
    [self, S] = useState(view.self);
  const [deadline, D] = useState(
    new Date(
      view.deadline - new Date(view.deadline).getTimezoneOffset() * 60000,
    )
      .toISOString()
      .slice(0, 16),
  );
  const [participants, P] = useState<RoomEdit["participants"]>(
    view.names.map((name, index) => ({ name, index })),
  );
  const [awards, A] = useState(view.awards);
  const [error, E] = useState(""),
    [busy, Bs] = useState(false),
    [help, H] = useState(false),
    [dragging, setDragging] = useState<number | null>(null),
    [dropTarget, setDropTarget] = useState<number | null>(null);
  const voting = view.status === "voting";
  const canEditPeople = view.step < 0;
  const canEditRoster = voting && !view.submitted.some(Boolean);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  function moveAward(from: number, to: number) {
    if (to < 0 || to >= awards.length || from === to) return;
    A((previous) => {
      const next = [...previous];
      const [award] = next.splice(from, 1);
      next.splice(to, 0, award);
      return next;
    });
  }
  function targetAt(x: number, y: number) {
    const row = document
      .elementFromPoint(x, y)
      ?.closest<HTMLElement>("[data-edit-award-row]");
    return row ? Number(row.dataset.editAwardRow) : null;
  }
  async function submit() {
    Bs(true);
    E("");
    try {
      await save({
        ballotVersion: view.ballotVersion,
        title: title.trim(),
        notice,
        deadline: Date.parse(deadline),
        self,
        awards: awards.map((a) => a.trim()),
        participants: participants.map((p) => ({ ...p, name: p.name.trim() })),
      });
    } catch (e) {
      E((e as Error).message);
    } finally {
      Bs(false);
    }
  }
  return (
    <dialog
      ref={dialog}
      className="roomEditDialog"
      aria-label="시상식 수정"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
    >
      <div className="roomEditHeader">
        <h2>시상식 수정</h2>
        <button
          type="button"
          className="editHelpBtn"
          aria-label="수정 규칙 도움말"
          aria-expanded={help}
          onClick={() => H((v) => !v)}
        >
          <HelpCircle size={18} />
        </button>
      </div>
      {help && (
        <div className="editHelpBox" role="region" aria-label="수정 규칙 안내">
          <ul>
            <li>
              <strong>시상식 이름 · 안내문</strong>: 언제든 수정할 수 있어요.
            </li>
            <li>
              <strong>투표 마감 시각</strong>: 투표가 끝나기 전까지 변경할 수
              있어요.
            </li>
            <li>
              <strong>참가자 이름 · 사진</strong>: 시상식이 시작되기 전까지
              수정할 수 있어요. 투표가 시작된 뒤에도 기존 표는 유지돼요.
            </li>
            <li>
              <strong>참가자 추가·삭제 · 시상 부문 · 본인 투표</strong>:
              아무도 투표하기 전까지만 변경할 수 있어요. 이미 입장한 참가자는
              삭제할 수 없고, 기존 개인 링크는 유지돼요.
            </li>
          </ul>
        </div>
      )}
      <div className="roomEditBody">
        <fieldset disabled={busy}>
        <label>
          시상식 이름
          <input
            value={title}
            maxLength={36}
            onChange={(e) => T(e.target.value)}
          />
        </label>
        <label>
          주최자 안내문
          <textarea
            maxLength={500}
            value={notice}
            onChange={(e) => N(e.target.value)}
          />
        </label>
        {voting && (
          <label>
            투표 마감
            <input
              type="datetime-local"
              value={deadline}
              onChange={(e) => D(e.target.value)}
            />
          </label>
        )}
        {canEditRoster && (
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={self} onChange={() => S(!self)} />
            본인 투표 허용
          </label>
        )}
        {canEditPeople && (
          <>
            <h3>참가자 이름 · 사진</h3>
            <p className="text-xs editHint">
              카메라를 눌러 사진을 등록·삭제하고 이름을 수정할 수 있어요.
            </p>
            <div className="editList">
              {participants.map((participant, i) => (
                <div
                  className={
                    "editParticipantRow" +
                    (canEditRoster ? " withDelete" : "")
                  }
                  key={participant.index ?? "new-" + i}
                >
                  {participant.index !== null ? (
                    <PhotoEditor
                      r={view}
                      index={participant.index}
                      save={async (image) => {
                        E("");
                        try {
                          await savePhoto(participant.index!, image);
                        } catch (e) {
                          E((e as Error).message);
                        }
                      }}
                    />
                  ) : (
                    <div
                      className="photoEdit editPhotoPending"
                      title="저장 후 사진을 등록할 수 있어요"
                    >
                      <span className="photoPlaceholder">
                        <Camera size={18} />
                      </span>
                    </div>
                  )}
                  <input
                    aria-label={"참가자" + (i + 1)}
                    placeholder={i === 0 ? "내 이름 (주최자)" : "참가자 이름"}
                    value={participant.name}
                    maxLength={14}
                    onChange={(e) =>
                      P((previous) =>
                        previous.map((p, j) =>
                          j === i ? { ...p, name: e.target.value } : p,
                        ),
                      )
                    }
                  />
                  {canEditRoster && (
                    <B
                      variant="ghost"
                      className="editDelete"
                      aria-label={"참가자 " + (i + 1) + " 삭제"}
                      disabled={
                        participants.length <= 3 ||
                        (participant.index !== null &&
                          view.joined[participant.index])
                      }
                      onClick={() =>
                        P((previous) => previous.filter((_, j) => i !== j))
                      }
                    >
                      <Trash2 size={16} />
                    </B>
                  )}
                </div>
              ))}
            </div>
            {canEditRoster && (
              <div className="editParticipantRow withDelete editAddRow">
                <span aria-hidden="true" />
                <B
                  variant="outline"
                  className="wizardAdd editAdd"
                  disabled={participants.length >= 30}
                  onClick={() =>
                    P((previous) => [...previous, { index: null, name: "" }])
                  }
                >
                  <Plus />
                  참가자 추가
                </B>
              </div>
            )}
          </>
        )}
        {canEditRoster ? (
          <>
            <h3>시상 부문</h3>
            <div className="editList">
              {awards.map((award, i) => (
                <div
                  className={
                    "editAwardRow" +
                    (dragging === i ? " dragging" : "") +
                    (dropTarget === i && dragging !== i ? " dropTarget" : "")
                  }
                  key={i}
                  data-edit-award-row={i}
                >
                  <button
                    type="button"
                    className="awardGrip"
                    aria-label={`${i + 1}번 시상 부문 순서 변경`}
                    onPointerDown={(e) => {
                      if (e.button !== 0) return;
                      e.currentTarget.setPointerCapture(e.pointerId);
                      setDragging(i);
                      setDropTarget(i);
                    }}
                    onPointerMove={(e) => {
                      if (e.currentTarget.hasPointerCapture(e.pointerId))
                        setDropTarget(targetAt(e.clientX, e.clientY));
                    }}
                    onPointerUp={(e) => {
                      const target = targetAt(e.clientX, e.clientY);
                      if (target !== null) moveAward(i, target);
                      setDragging(null);
                      setDropTarget(null);
                    }}
                    onPointerCancel={() => {
                      setDragging(null);
                      setDropTarget(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "ArrowUp" || e.key === "ArrowDown") {
                        e.preventDefault();
                        moveAward(i, i + (e.key === "ArrowUp" ? -1 : 1));
                      }
                    }}
                  >
                    <GripVertical size={16} />
                  </button>
                  <input
                    aria-label={"시상 부문" + (i + 1)}
                    placeholder="시상 부문 이름"
                    value={award}
                    maxLength={24}
                    onChange={(e) =>
                      A((previous) =>
                        previous.map((a, j) => (j === i ? e.target.value : a)),
                      )
                    }
                  />
                  <div className="awardArrows">
                    <button
                      type="button"
                      aria-label={i + 1 + "번 위로"}
                      disabled={i === 0}
                      onClick={() => moveAward(i, i - 1)}
                    >
                      <ChevronUp size={16} />
                    </button>
                    <button
                      type="button"
                      aria-label={i + 1 + "번 아래로"}
                      disabled={i === awards.length - 1}
                      onClick={() => moveAward(i, i + 1)}
                    >
                      <ChevronDown size={16} />
                    </button>
                  </div>
                  <B
                    variant="ghost"
                    className="editDelete"
                    aria-label={"시상 부문 " + (i + 1) + " 삭제"}
                    disabled={awards.length <= 1}
                    onClick={() =>
                      A((previous) => previous.filter((_, j) => i !== j))
                    }
                  >
                    <Trash2 size={16} />
                  </B>
                </div>
              ))}
            </div>
            <div className="editAwardRow editAddRow">
              <span aria-hidden="true" />
              <B
                variant="outline"
                className="wizardAdd editAdd"
                disabled={awards.length >= 12}
                onClick={() => A((previous) => [...previous, ""])}
              >
                <Plus />
                시상 부문 추가
              </B>
            </div>
            <p className="text-xs">
              이미 입장한 참가자의 개인 링크는 유지됩니다.
            </p>
          </>
        ) : (
          <p className="text-xs">
            {canEditPeople
              ? "투표가 시작되어 참가자 추가·삭제와 시상 부문은 변경할 수 없지만, 이름과 사진은 수정할 수 있습니다."
              : "시상식이 시작되어 참가자와 시상 부문은 변경할 수 없습니다."}
          </p>
        )}
        </fieldset>
      </div>
      <div className="roomEditFooter">
        {error && (
          <p role="alert" className="editError">
            {error}
          </p>
        )}
        <nav>
          <B variant="outline" disabled={busy} onClick={close}>
            취소
          </B>
          <B disabled={busy || !title.trim()} onClick={submit}>
            수정 저장
          </B>
        </nav>
      </div>
    </dialog>
  );
}
