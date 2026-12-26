"use client";

/* eslint-disable @next/next/no-img-element */
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import QRCode from "qrcode";
import AppDialog from "@/src/components/common/app-dialog";
import { Button } from "@/src/components/tailgrids/core/button";

export interface QrSpace {
    code: string;
    name: string;
    floor: string;
    block: string;
}

// Same text as Python's json.dumps in task_service.py
function payload(s: QrSpace) {
    const fields = { app: "ebersih", version: "1.0", type: "space", space_code: s.code, space_name: s.name, floor: s.floor, block: s.block };
    const text = (v: string) => JSON.stringify(v).replace(/[\u007f-\uffff]/g, (c) => "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0"));
    return `{${Object.entries(fields).map(([k, v]) => `${text(k)}: ${text(v)}`).join(", ")}}`;
}

const PRINT_CSS = `
.qr-print { display: none; }
@media print {
    @page { size: A4; margin: 0; }
    body > *:not(.qr-print) { display: none !important; }
    .qr-print { display: flex !important; }
}`;

function Sheet({ space, image }: { space: QrSpace; image: string }) {
    return (
        <div className="qr-print" style={{ width: "210mm", height: "296mm", boxSizing: "border-box", padding: "20mm", flexDirection: "column", alignItems: "center", textAlign: "center", gap: "7mm", color: "#000", background: "#fff" }}>
            <img src="/images/uitm-logo.png" alt="UiTM" style={{ height: "30mm" }} />
            <p style={{ fontSize: "16pt" }}>eBersih · Universiti Teknologi MARA</p>
            <img src={image} alt="" style={{ width: "130mm", height: "130mm" }} />
            <p style={{ fontSize: "36pt", fontWeight: 700 }}>{space.code}</p>
            <p style={{ fontSize: "20pt" }}>{space.name}</p>
            <p style={{ fontSize: "14pt" }}>{[space.block, space.floor].filter(Boolean).join(" · ")}</p>
            <p style={{ fontSize: "12pt", marginTop: "auto" }}>Scan with the eBersih app. Please do not remove.</p>
        </div>
    );
}

export default function SpaceQr({ space, onClose }: { space: QrSpace | null; onClose: () => void }) {
    const [qr, setQr] = useState<{ code: string; image: string }>();

    useEffect(() => {
        if (!space) return;
        QRCode.toDataURL(payload(space), { width: 1200, margin: 2, errorCorrectionLevel: "Q" })
            .then((image) => setQr({ code: space.code, image }));
    }, [space]);

    const image = space && qr?.code === space.code ? qr.image : undefined;

    return (
        <>
            <AppDialog open={!!space} onClose={onClose} title={`QR code: ${space?.code ?? ""}`} description={space?.name ?? ""}
                action={<Button size="lg" className="px-3.5 text-sm" isDisabled={!image} onClick={() => window.print()}>Print QR code</Button>}>
                {image && <img src={image} alt={`QR code for ${space?.code}`} className="mx-auto size-64 rounded-lg" />}
            </AppDialog>
            {space && image && createPortal(<><style>{PRINT_CSS}</style><Sheet space={space} image={image} /></>, document.body)}
        </>
    );
}
