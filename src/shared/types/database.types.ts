// Tipos escritos a mano desde supabase/migrations/001_esquema_fotografia.sql
// con el mismo formato que `supabase gen types`. Para regenerarlos:
//   npx supabase gen types typescript --project-id ngncfoxovnqmltktfpgd > src/shared/types/database.types.ts

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: "13.0.5"
  }
  public: {
    Tables: {
      lugares: {
        Row: {
          id: string
          nombre: string
          precio_foto: number
          precio_extra: number
          modo_extra: Database["public"]["Enums"]["modo_extra"]
          costo_hoja: number
          activo: boolean
          creado_en: string
          /** super admin que lo atiende como encargado (SQL 007) */
          atendido_por: string | null
        }
        Insert: {
          atendido_por?: string | null
          id?: string
          nombre: string
          precio_foto?: number
          precio_extra?: number
          modo_extra?: Database["public"]["Enums"]["modo_extra"]
          costo_hoja?: number
          activo?: boolean
          creado_en?: string
        }
        Update: {
          atendido_por?: string | null
          id?: string
          nombre?: string
          precio_foto?: number
          precio_extra?: number
          modo_extra?: Database["public"]["Enums"]["modo_extra"]
          costo_hoja?: number
          activo?: boolean
          creado_en?: string
        }
        Relationships: []
      }
      perfiles: {
        Row: {
          id: string
          nombre: string
          usuario: string
          rol: Database["public"]["Enums"]["rol_usuario"]
          lugar_id: string | null
          activo: boolean
          expira_en: string | null
          creado_por: string | null
          creado_en: string
        }
        Insert: {
          id: string
          nombre: string
          usuario: string
          rol: Database["public"]["Enums"]["rol_usuario"]
          lugar_id?: string | null
          activo?: boolean
          expira_en?: string | null
          creado_por?: string | null
          creado_en?: string
        }
        Update: {
          id?: string
          nombre?: string
          usuario?: string
          rol?: Database["public"]["Enums"]["rol_usuario"]
          lugar_id?: string | null
          activo?: boolean
          expira_en?: string | null
          creado_por?: string | null
          creado_en?: string
        }
        Relationships: [
          {
            foreignKeyName: "perfiles_lugar_id_fkey"
            columns: ["lugar_id"]
            isOneToOne: false
            referencedRelation: "lugares"
            referencedColumns: ["id"]
          },
        ]
      }
      paquetes: {
        Row: {
          id: string
          lugar_id: string
          cantidad: number
          precio: number
          activo: boolean
        }
        Insert: {
          id?: string
          lugar_id: string
          cantidad: number
          precio: number
          activo?: boolean
        }
        Update: {
          id?: string
          lugar_id?: string
          cantidad?: number
          precio?: number
          activo?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "paquetes_lugar_id_fkey"
            columns: ["lugar_id"]
            isOneToOne: false
            referencedRelation: "lugares"
            referencedColumns: ["id"]
          },
        ]
      }
      eventos: {
        Row: {
          id: string
          lugar_id: string
          nombre: string
          fecha: string
          personas: number | null
          fotos_por_persona: number | null
          tipo: string | null
          personas_exacto: boolean
          compran_de_10: number | null
          personas_reales: number | null
          papel_agotado: boolean | null
          cerrado: boolean
          creado_por: string | null
          creado_en: string
        }
        Insert: {
          id?: string
          lugar_id: string
          nombre: string
          fecha?: string
          personas?: number | null
          fotos_por_persona?: number | null
          tipo?: string | null
          personas_exacto?: boolean
          compran_de_10?: number | null
          personas_reales?: number | null
          papel_agotado?: boolean | null
          cerrado?: boolean
          creado_por?: string | null
          creado_en?: string
        }
        Update: {
          id?: string
          lugar_id?: string
          nombre?: string
          fecha?: string
          personas?: number | null
          fotos_por_persona?: number | null
          tipo?: string | null
          personas_exacto?: boolean
          compran_de_10?: number | null
          personas_reales?: number | null
          papel_agotado?: boolean | null
          cerrado?: boolean
          creado_por?: string | null
          creado_en?: string
        }
        Relationships: [
          {
            foreignKeyName: "eventos_lugar_id_fkey"
            columns: ["lugar_id"]
            isOneToOne: false
            referencedRelation: "lugares"
            referencedColumns: ["id"]
          },
        ]
      }
      turnos: {
        Row: {
          id: string
          evento_id: string
          lugar_id: string
          nombre: string
          estado: Database["public"]["Enums"]["estado_turno"]
          papel_inicial: number | null
          papel_sucio: number
          papel_final: number | null
          abierto_en: string
          cerrado_en: string | null
          cerrado_por: string | null
        }
        Insert: {
          id?: string
          evento_id: string
          lugar_id?: string
          nombre?: string
          estado?: Database["public"]["Enums"]["estado_turno"]
          papel_inicial?: number | null
          papel_sucio?: number
          papel_final?: number | null
          abierto_en?: string
          cerrado_en?: string | null
          cerrado_por?: string | null
        }
        Update: {
          id?: string
          evento_id?: string
          lugar_id?: string
          nombre?: string
          estado?: Database["public"]["Enums"]["estado_turno"]
          papel_inicial?: number | null
          papel_sucio?: number
          papel_final?: number | null
          abierto_en?: string
          cerrado_en?: string | null
          cerrado_por?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "turnos_evento_id_fkey"
            columns: ["evento_id"]
            isOneToOne: false
            referencedRelation: "eventos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "turnos_lugar_id_fkey"
            columns: ["lugar_id"]
            isOneToOne: false
            referencedRelation: "lugares"
            referencedColumns: ["id"]
          },
        ]
      }
      ventas: {
        Row: {
          id: string
          turno_id: string
          lugar_id: string
          cantidad: number
          total: number
          metodo: Database["public"]["Enums"]["metodo_pago"]
          cajero_id: string | null
          vendida_en: string
          recibida_en: string
          anulada: boolean
          motivo_anulacion: string | null
          anulada_por: string | null
          /** lo que dijo el teléfono que cobró (SQL 009) */
          cobrado: number | null
        }
        Insert: {
          id: string
          turno_id: string
          lugar_id?: string
          cantidad: number
          total?: number
          metodo?: Database["public"]["Enums"]["metodo_pago"]
          cajero_id?: string | null
          vendida_en?: string
          recibida_en?: string
          anulada?: boolean
          motivo_anulacion?: string | null
          anulada_por?: string | null
          cobrado?: number | null
        }
        Update: {
          id?: string
          turno_id?: string
          lugar_id?: string
          cantidad?: number
          total?: number
          metodo?: Database["public"]["Enums"]["metodo_pago"]
          cajero_id?: string | null
          vendida_en?: string
          recibida_en?: string
          anulada?: boolean
          motivo_anulacion?: string | null
          anulada_por?: string | null
          cobrado?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "ventas_turno_id_fkey"
            columns: ["turno_id"]
            isOneToOne: false
            referencedRelation: "turnos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ventas_lugar_id_fkey"
            columns: ["lugar_id"]
            isOneToOne: false
            referencedRelation: "lugares"
            referencedColumns: ["id"]
          },
        ]
      }
      cierres_caja: {
        Row: {
          id: string
          turno_id: string
          lugar_id: string
          cajero_id: string
          efectivo_contado: number
          efectivo_esperado: number
          sinpe: number
          ventas: number
          diferencia: number
          nota: string | null
          creado_en: string
          /** true = caja de todo el turno (SQL 007); false = cierre viejo, solo de esa persona */
          turno_completo: boolean
        }
        Insert: never
        Update: never
        Relationships: []
      }
      /** SQL 009: ventas que la base no aceptó, por resolver */
      ventas_rechazadas: {
        Row: {
          id: string
          turno_id: string
          cajero_id: string | null
          reportada_por: string | null
          cantidad: number
          total: number
          metodo: Database["public"]["Enums"]["metodo_pago"]
          vendida_en: string
          motivo: string | null
          creado_en: string
          resuelta_en: string | null
          resuelta_por: string | null
          aceptada: boolean | null
        }
        Insert: never
        Update: never
        Relationships: [
          {
            foreignKeyName: "ventas_rechazadas_turno_id_fkey"
            columns: ["turno_id"]
            isOneToOne: false
            referencedRelation: "turnos"
            referencedColumns: ["id"]
          },
        ]
      }
      /** SQL 008: la escribe solo la base; la lee solo el super admin */
      bitacora: {
        Row: {
          id: number
          creado_en: string
          quien: string | null
          lugar_id: string | null
          evento_id: string | null
          turno_id: string | null
          accion: string
          detalle: string
        }
        Insert: never
        Update: never
        Relationships: []
      }
      gastos: {
        Row: {
          id: string
          evento_id: string
          lugar_id: string
          concepto: string
          monto: number
          creado_por: string | null
          creado_en: string
        }
        Insert: {
          id?: string
          evento_id: string
          lugar_id?: string
          concepto: string
          monto: number
          creado_por?: string | null
          creado_en?: string
        }
        Update: {
          id?: string
          evento_id?: string
          lugar_id?: string
          concepto?: string
          monto?: number
          creado_por?: string | null
          creado_en?: string
        }
        Relationships: [
          {
            foreignKeyName: "gastos_evento_id_fkey"
            columns: ["evento_id"]
            isOneToOne: false
            referencedRelation: "eventos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gastos_lugar_id_fkey"
            columns: ["lugar_id"]
            isOneToOne: false
            referencedRelation: "lugares"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      administra_lugar: {
        Args: { p_lugar: string }
        Returns: boolean
      }
      es_super_admin: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      estado_corte: {
        Args: { p_turno: string }
        Returns: {
          turno_id: string
          estado: Database["public"]["Enums"]["estado_turno"]
          papel_inicial: number | null
          fotos_vendidas: number | null
          papel_sucio: number
          papel_final: number | null
          papel_esperado: number | null
          diferencia: number | null
        }[]
      }
      mi_lugar: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      mi_rol: {
        Args: Record<PropertyKey, never>
        Returns: Database["public"]["Enums"]["rol_usuario"]
      }
      precio_fotos: {
        Args: { p_lugar: string; p_cantidad: number }
        Returns: number
      }
      puede_ver_lugar: {
        Args: { p_lugar: string }
        Returns: boolean
      }
      cerrar_caja: {
        Args: { p_turno: string; p_efectivo: number; p_nota?: string | null }
        Returns: Database["public"]["Tables"]["cierres_caja"]["Row"]
      }
      nota_cierre: {
        Args: { p_turno: string; p_nota: string }
        Returns: undefined
      }
      reabrir_cierre: {
        Args: { p_cierre: string }
        Returns: undefined
      }
      reportar_rechazada: {
        Args: {
          p_id: string
          p_turno: string
          p_cajero: string
          p_cantidad: number
          p_metodo: Database["public"]["Enums"]["metodo_pago"]
          p_total: number
          p_vendida_en: string
          p_motivo: string | null
        }
        Returns: boolean
      }
      resolver_rechazada: {
        Args: { p_id: string; p_aceptar: boolean }
        Returns: undefined
      }
      corregir_venta: {
        Args: {
          p_venta: string
          p_nueva: string
          p_cantidad: number
          p_metodo: Database["public"]["Enums"]["metodo_pago"]
          p_motivo?: string | null
          p_cobrado?: number | null
        }
        Returns: string | null
      }
      mover_evento: {
        Args: { p_evento: string; p_lugar: string; p_perfiles?: string[] }
        Returns: undefined
      }
      registrar_corte: {
        Args: {
          p_turno: string
          p_papel_inicial: number | null
          p_papel_sucio: number | null
          p_papel_final: number | null
          p_cerrar?: boolean
        }
        Returns: {
          turno_id: string
          estado: Database["public"]["Enums"]["estado_turno"]
          papel_inicial: number | null
          fotos_vendidas: number | null
          papel_sucio: number
          papel_final: number | null
          papel_esperado: number | null
          diferencia: number | null
        }[]
      }
      historial_eventos: {
        Args: { p_limite?: number }
        Returns: {
          id: string
          lugar_id: string
          lugar: string
          nombre: string
          tipo: string | null
          personas: number | null
          fotos: number
          ventas: number
          papel_sucio: number
          papel_agotado: boolean
        }[]
      }
      reporte_eventos: {
        Args: { p_desde?: string | null; p_hasta?: string | null; p_lugar?: string | null }
        Returns: {
          evento_id: string
          evento: string
          fecha: string
          lugar_id: string
          lugar: string
          fotos: number
          ventas_total: number
          efectivo: number
          sinpe: number
          papel_sucio: number
          costo_papel: number
          gastos: number
          ganancia: number
        }[]
      }
    }
    Enums: {
      estado_turno: "abierto" | "cerrado"
      metodo_pago: "efectivo" | "sinpe"
      modo_extra: "por_foto" | "repetir_paquetes"
      rol_usuario: "super_admin" | "encargado" | "cajero" | "impresor"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type PublicSchema = Database["public"]

export type Tables<T extends keyof PublicSchema["Tables"]> = PublicSchema["Tables"][T]["Row"]
export type TablesInsert<T extends keyof PublicSchema["Tables"]> = PublicSchema["Tables"][T]["Insert"]
export type TablesUpdate<T extends keyof PublicSchema["Tables"]> = PublicSchema["Tables"][T]["Update"]
export type Enums<T extends keyof PublicSchema["Enums"]> = PublicSchema["Enums"][T]
export type FunctionReturns<T extends keyof PublicSchema["Functions"]> = PublicSchema["Functions"][T]["Returns"]

export type Lugar = Tables<"lugares">
export type Perfil = Tables<"perfiles">
export type Paquete = Tables<"paquetes">
export type Evento = Tables<"eventos">
export type Turno = Tables<"turnos">
export type Venta = Tables<"ventas">
export type Gasto = Tables<"gastos">
export type CierreCaja = Tables<"cierres_caja">
export type Bitacora = Tables<"bitacora">
export type Rol = Enums<"rol_usuario">
export type MetodoPago = Enums<"metodo_pago">
export type ModoExtra = Enums<"modo_extra">
export type EstadoCorte = FunctionReturns<"estado_corte">[number]
export type FilaReporte = FunctionReturns<"reporte_eventos">[number]
