import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/shared/components/ui/dialog"
import { Button } from "@/shared/components/ui/button"
import { AlertTriangle } from "lucide-react"

interface ConfirmModalProps {
    open: boolean
    onOpenChange: (open: boolean) => void
    onConfirm: () => void
    title?: string
    description?: string
    confirmText?: string
    cancelText?: string
    variant?: "default" | "destructive"
    isLoading?: boolean
}

export function ConfirmModal({
    open,
    onOpenChange,
    onConfirm,
    title = "Confirmar acción",
    description = "¿Estás seguro de que deseas realizar esta acción? Esta acción no se puede deshacer.",
    confirmText = "Confirmar",
    cancelText = "Cancelar",
    variant = "destructive",
    isLoading = false
}: ConfirmModalProps) {
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-[400px] border-border bg-popover shadow-2xl">
                <DialogHeader className="flex flex-col items-center gap-4 px-6 text-center">
                    <div className={`flex size-14 items-center justify-center rounded-full ring-1 ${variant === 'destructive' ? 'bg-destructive/10 text-destructive ring-destructive/40' : 'bg-primary/10 text-acento ring-primary/40'}`}>
                        <AlertTriangle className="size-7" />
                    </div>
                    <div className="space-y-2">
                        <DialogTitle className="titular text-xl text-foreground">
                            {title}
                        </DialogTitle>
                        <DialogDescription className="text-sm text-muted-foreground">
                            {description}
                        </DialogDescription>
                    </div>
                </DialogHeader>

                <DialogFooter className="mt-2 grid grid-cols-2 gap-3 sm:grid">
                    <Button
                        type="button"
                        variant={variant === "destructive" ? "destructive" : "default"}
                        onClick={onConfirm}
                        disabled={isLoading}
                        className={`h-auto min-h-12 whitespace-normal rounded-xl px-3 py-2 font-semibold transition-all ${
                            variant !== "destructive"
                                ? "btn-primario"
                                : "bg-destructive text-primary-foreground hover:brightness-110"
                        }`}
                    >
                        {isLoading ? "Procesando..." : confirmText}
                    </Button>
                    <Button
                        type="button"
                        variant="ghost"
                        onClick={() => onOpenChange(false)}
                        disabled={isLoading}
                        className="h-auto min-h-12 whitespace-normal rounded-xl px-3 py-2 text-muted-foreground hover:bg-accent hover:text-foreground font-medium transition-all"
                    >
                        {cancelText}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    )
}
