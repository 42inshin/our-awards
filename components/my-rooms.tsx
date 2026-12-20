import { useEffect, useState } from "react";
import { recoverRooms } from "@/lib/client";
import { savedRooms, saveRoom, openSavedRoom, SavedRoom } from "@/lib/my-rooms";
import { Button as B } from "./ui/button";

export default function MyRooms() {
  const [rooms, setRooms] = useState<SavedRoom[]>([]);
  useEffect(() => {
    setRooms(savedRooms());
    recoverRooms()
      .then((records) => {
        for (const room of records) {
          if (
            !savedRooms().some(
              (saved) => saved.id === room.id && saved.scope === room.scope,
            )
          )
            saveRoom(room);
        }
        setRooms(savedRooms());
      })
      .catch(() => {});
  }, []);
  return (
    <>
      <h2>내 시상식</h2>
      {[true, false].map((host) => {
        const items = rooms.filter((room) => room.host === host);
        return (
          <div className="myRoomGroup" key={String(host)}>
            <h3>
              {host ? "내가 만든 시상식" : "초대받은 시상식"}{" "}
              <span>{items.length}</span>
            </h3>
            {items.length ? (
              items.map((room) => (
                <button
                  className="myRoomCard"
                  key={room.id + room.scope}
                  onClick={() => openSavedRoom(room)}
                >
                  <strong>{room.title}</strong>
                  <small>
                    {room.name} 님 · {host ? "주최자" : "참가자"}
                  </small>
                  <span aria-hidden>→</span>
                </button>
              ))
            ) : (
              <p>아직 {host ? "만든" : "초대받은"} 시상식이 없어요.</p>
            )}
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
    </>
  );
}
