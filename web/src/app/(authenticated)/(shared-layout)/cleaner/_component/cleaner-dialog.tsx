"use client";

import { ReactNode } from "react";
import { Dialog, DialogBody, DialogClose, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/src/components/tailgrids/core/dialog";
import { Backdrop, OverlayWrapper } from "@/src/components/tailgrids/core/overlay";
import { buttonStyles } from "@/src/components/tailgrids/core/button";

export default function CleanerDialog({ open, onClose, title, description, children, action }: {
    open: boolean; onClose: () => void; title: string; description: string; children?: ReactNode; action?: ReactNode;
}) {
    return (
        <OverlayWrapper isOpen={open} onOpenChange={(o) => !o && onClose()}>
            <Backdrop isDismissable>
                <Dialog className="max-w-125 p-0">
                    <DialogHeader className="gap-1 border-b border-card-border py-4 pr-14 pl-5">
                        <DialogTitle className="text-xl leading-7">{title}</DialogTitle>
                        <DialogDescription className="text-text-tertiary">{description}</DialogDescription>
                    </DialogHeader>
                    {children && <DialogBody className="max-h-[60vh] space-y-3 overflow-y-auto px-5 py-4">{children}</DialogBody>}
                    <DialogFooter className="border-t border-card-border px-5 py-4">
                        <DialogClose className={buttonStyles({ appearance: "outline", size: "lg", className: "px-3.5 text-sm" })}>Close</DialogClose>
                        {action}
                    </DialogFooter>
                </Dialog>
            </Backdrop>
        </OverlayWrapper>
    );
}
