export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      blocked_slots: {
        Row: {
          date: string
          professional_id: string
          reason: string | null
          slot: string
        }
        ComputedFields: never
        Insert: {
          date: string
          professional_id?: string
          reason?: string | null
          slot: string
        }
        Update: {
          date?: string
          professional_id?: string
          reason?: string | null
          slot?: string
        }
        Relationships: []
      }
      booked_slots: {
        Row: {
          booking_id: string
          date: string
          professional_id: string
          slot: string
        }
        ComputedFields: never
        Insert: {
          booking_id: string
          date: string
          professional_id?: string
          slot: string
        }
        Update: {
          booking_id?: string
          date?: string
          professional_id?: string
          slot?: string
        }
        Relationships: [
          {
            foreignKeyName: "booked_slots_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
        ]
      }
      bookings: {
        Row: {
          attendance_pricing: Json | null
          cancelled_at: string | null
          created_at: string
          date: string
          id: string
          name: string
          payment_method: string
          payment_status: string
          phone: string
          price_cents: number
          price_variable: number
          professional_id: string
          receipt_key: string | null
          service_id: string
          status: string
          time: string
          user_sub: string | null
        }
        ComputedFields: never
        Insert: {
          attendance_pricing?: Json | null
          cancelled_at?: string | null
          created_at: string
          date: string
          id: string
          name: string
          payment_method?: string
          payment_status?: string
          phone: string
          price_cents?: number
          price_variable?: number
          professional_id?: string
          receipt_key?: string | null
          service_id: string
          status?: string
          time: string
          user_sub?: string | null
        }
        Update: {
          attendance_pricing?: Json | null
          cancelled_at?: string | null
          created_at?: string
          date?: string
          id?: string
          name?: string
          payment_method?: string
          payment_status?: string
          phone?: string
          price_cents?: number
          price_variable?: number
          professional_id?: string
          receipt_key?: string | null
          service_id?: string
          status?: string
          time?: string
          user_sub?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "bookings_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          },
        ]
      }
      cash_entries: {
        Row: {
          actor: string
          amount_cents: number
          category: string
          created_at: string
          date: string
          id: string
          kind: string
          note: string
          source_key: string | null
          void_reason: string | null
          voided_at: string | null
        }
        ComputedFields: never
        Insert: {
          actor: string
          amount_cents: number
          category: string
          created_at: string
          date: string
          id: string
          kind: string
          note: string
          source_key?: string | null
          void_reason?: string | null
          voided_at?: string | null
        }
        Update: {
          actor?: string
          amount_cents?: number
          category?: string
          created_at?: string
          date?: string
          id?: string
          kind?: string
          note?: string
          source_key?: string | null
          void_reason?: string | null
          voided_at?: string | null
        }
        Relationships: []
      }
      inventory_operations: {
        Row: {
          actor_sub: string
          applied: number
          created_at: string
          kind: string
          note: string
          payload: string
          product_id: string
          quantity: number
          request_key: string
          unit_cost_cents: number
        }
        ComputedFields: never
        Insert: {
          actor_sub: string
          applied?: number
          created_at: string
          kind: string
          note: string
          payload: string
          product_id: string
          quantity: number
          request_key: string
          unit_cost_cents: number
        }
        Update: {
          actor_sub?: string
          applied?: number
          created_at?: string
          kind?: string
          note?: string
          payload?: string
          product_id?: string
          quantity?: number
          request_key?: string
          unit_cost_cents?: number
        }
        Relationships: [
          {
            foreignKeyName: "inventory_operations_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          body: string
          created_at: string
          id: string
          sender: string
          user_sub: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at: string
          id: string
          sender: string
          user_sub: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          sender?: string
          user_sub?: string
        }
        Relationships: []
      }
      owner_notifications: {
        Row: {
          body: string
          created_at: string
          email_attempts: number
          email_error: string | null
          email_provider_id: string | null
          email_status: string
          id: string
          kind: string
          last_attempt_at: string | null
          link: string
          read_at: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at: string
          email_attempts?: number
          email_error?: string | null
          email_provider_id?: string | null
          email_status?: string
          id: string
          kind: string
          last_attempt_at?: string | null
          link: string
          read_at?: string | null
          title: string
        }
        Update: {
          body?: string
          created_at?: string
          email_attempts?: number
          email_error?: string | null
          email_provider_id?: string | null
          email_status?: string
          id?: string
          kind?: string
          last_attempt_at?: string | null
          link?: string
          read_at?: string | null
          title?: string
        }
        Relationships: []
      }
      portfolio: {
        Row: {
          active: number
          alt_text: string
          category: string
          id: string
          image_key: string
          sort_order: number
          title: string
        }
        ComputedFields: never
        Insert: {
          active?: number
          alt_text?: string
          category?: string
          id: string
          image_key: string
          sort_order?: number
          title: string
        }
        Update: {
          active?: number
          alt_text?: string
          category?: string
          id?: string
          image_key?: string
          sort_order?: number
          title?: string
        }
        Relationships: []
      }
      product_images: {
        Row: {
          id: string
          image_key: string
          product_id: string | null
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          id: string
          image_key: string
          product_id?: string | null
          sort_order?: number
        }
        Update: {
          id?: string
          image_key?: string
          product_id?: string | null
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "product_images_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      product_order_items: {
        Row: {
          id: string
          is_preorder: number
          order_id: string
          product_id: string
          product_name: string
          quantity: number
          unit_price_cents: number
        }
        ComputedFields: never
        Insert: {
          id: string
          is_preorder?: number
          order_id: string
          product_id: string
          product_name: string
          quantity: number
          unit_price_cents: number
        }
        Update: {
          id?: string
          is_preorder?: number
          order_id?: string
          product_id?: string
          product_name?: string
          quantity?: number
          unit_price_cents?: number
        }
        Relationships: [
          {
            foreignKeyName: "product_order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "product_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_order_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      product_orders: {
        Row: {
          booking_id: string
          created_at: string
          id: string
          payment_status: string
          request_key: string
          status: string
          total_cents: number
          updated_at: string
          user_sub: string
        }
        ComputedFields: never
        Insert: {
          booking_id: string
          created_at: string
          id: string
          payment_status?: string
          request_key: string
          status?: string
          total_cents: number
          updated_at: string
          user_sub: string
        }
        Update: {
          booking_id?: string
          created_at?: string
          id?: string
          payment_status?: string
          request_key?: string
          status?: string
          total_cents?: number
          updated_at?: string
          user_sub?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_orders_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
        ]
      }
      product_sale_items: {
        Row: {
          id: string
          is_preorder: number
          product_id: string
          product_name: string
          quantity: number
          sale_id: string
          unit_price_cents: number
        }
        ComputedFields: never
        Insert: {
          id: string
          is_preorder?: number
          product_id: string
          product_name: string
          quantity: number
          sale_id: string
          unit_price_cents: number
        }
        Update: {
          id?: string
          is_preorder?: number
          product_id?: string
          product_name?: string
          quantity?: number
          sale_id?: string
          unit_price_cents?: number
        }
        Relationships: [
          {
            foreignKeyName: "product_sale_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_sale_items_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: false
            referencedRelation: "product_sales"
            referencedColumns: ["id"]
          },
        ]
      }
      product_sales: {
        Row: {
          created_at: string
          customer_email: string
          customer_name: string
          customer_phone: string
          id: string
          payment_method: string
          payment_status: string
          pickup_method: string
          receipt_key: string | null
          request_key: string
          status: string
          total_cents: number
          updated_at: string
          user_sub: string | null
        }
        ComputedFields: never
        Insert: {
          created_at: string
          customer_email: string
          customer_name: string
          customer_phone: string
          id: string
          payment_method: string
          payment_status: string
          pickup_method?: string
          receipt_key?: string | null
          request_key: string
          status?: string
          total_cents: number
          updated_at: string
          user_sub?: string | null
        }
        Update: {
          created_at?: string
          customer_email?: string
          customer_name?: string
          customer_phone?: string
          id?: string
          payment_method?: string
          payment_status?: string
          pickup_method?: string
          receipt_key?: string | null
          request_key?: string
          status?: string
          total_cents?: number
          updated_at?: string
          user_sub?: string | null
        }
        Relationships: []
      }
      products: {
        Row: {
          active: number
          allow_preorder: number
          created_at: string
          description: string
          id: string
          image_key: string | null
          inventory_request_key: string | null
          minimum_stock: number
          name: string
          price_cents: number
          stock: number
          unit_cost_cents: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: number
          allow_preorder?: number
          created_at: string
          description?: string
          id: string
          image_key?: string | null
          inventory_request_key?: string | null
          minimum_stock?: number
          name: string
          price_cents: number
          stock?: number
          unit_cost_cents?: number
          updated_at: string
        }
        Update: {
          active?: number
          allow_preorder?: number
          created_at?: string
          description?: string
          id?: string
          image_key?: string | null
          inventory_request_key?: string | null
          minimum_stock?: number
          name?: string
          price_cents?: number
          stock?: number
          unit_cost_cents?: number
          updated_at?: string
        }
        Relationships: []
      }
      professionals: {
        Row: {
          active: boolean
          bio: string
          created_at: string
          custom_domain: string | null
          id: string
          invite_email: string
          name: string
          schedule: NonNullable<Json>
          slug: string
          user_id: string | null
          whatsapp: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          bio?: string
          created_at?: string
          custom_domain?: string | null
          id?: string
          invite_email: string
          name: string
          schedule?: NonNullable<Json>
          slug: string
          user_id?: string | null
          whatsapp?: string
        }
        Update: {
          active?: boolean
          bio?: string
          created_at?: string
          custom_domain?: string | null
          id?: string
          invite_email?: string
          name?: string
          schedule?: NonNullable<Json>
          slug?: string
          user_id?: string | null
          whatsapp?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          email: string
          id: string
          name: string
          original_sub: string | null
          phone: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id: string
          name?: string
          original_sub?: string | null
          phone?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          name?: string
          original_sub?: string | null
          phone?: string | null
        }
        Relationships: []
      }
      push_deliveries: {
        Row: {
          created_at: string
          endpoint: string
          id: string
        }
        ComputedFields: never
        Insert: {
          created_at: string
          endpoint: string
          id: string
        }
        Update: {
          created_at?: string
          endpoint?: string
          id?: string
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          p256dh: string
          user_sub: string
        }
        ComputedFields: never
        Insert: {
          auth: string
          created_at: string
          endpoint: string
          p256dh: string
          user_sub: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          p256dh?: string
          user_sub?: string
        }
        Relationships: []
      }
      service_completions: {
        Row: {
          actor: string
          booking_id: string
          created_at: string
          id: string
          revenue_cents: number
          void_reason: string | null
          voided_at: string | null
        }
        ComputedFields: never
        Insert: {
          actor: string
          booking_id: string
          created_at: string
          id: string
          revenue_cents: number
          void_reason?: string | null
          voided_at?: string | null
        }
        Update: {
          actor?: string
          booking_id?: string
          created_at?: string
          id?: string
          revenue_cents?: number
          void_reason?: string | null
          voided_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "service_completions_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
        ]
      }
      service_supplies: {
        Row: {
          id: string
          quantity_milli: number
          service_id: string
          supply_id: string
        }
        ComputedFields: never
        Insert: {
          id: string
          quantity_milli: number
          service_id: string
          supply_id: string
        }
        Update: {
          id?: string
          quantity_milli?: number
          service_id?: string
          supply_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "service_supplies_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_supplies_supply_id_fkey"
            columns: ["supply_id"]
            isOneToOne: false
            referencedRelation: "supplies"
            referencedColumns: ["id"]
          },
        ]
      }
      services: {
        Row: {
          active: number
          allow_in_person_payment: number
          description: string | null
          duration_min: number
          icon: string | null
          id: string
          interleaved_blocks: string | null
          name: string
          price_cents: number
          price_variable: number
          professional_id: string
        }
        ComputedFields: never
        Insert: {
          active?: number
          allow_in_person_payment?: number
          description?: string | null
          duration_min: number
          icon?: string | null
          id: string
          interleaved_blocks?: string | null
          name: string
          price_cents: number
          price_variable?: number
          professional_id?: string
        }
        Update: {
          active?: number
          allow_in_person_payment?: number
          description?: string | null
          duration_min?: number
          icon?: string | null
          id?: string
          interleaved_blocks?: string | null
          name?: string
          price_cents?: number
          price_variable?: number
          professional_id?: string
        }
        Relationships: []
      }
      settings: {
        Row: {
          key: string
          value: string
        }
        ComputedFields: never
        Insert: {
          key: string
          value: string
        }
        Update: {
          key?: string
          value?: string
        }
        Relationships: []
      }
      stock_movements: {
        Row: {
          actor_sub: string | null
          created_at: string
          id: string
          kind: string
          note: string
          product_id: string
          quantity_delta: number
          request_key: string | null
          stock_after: number
          stock_before: number
          unit_cost_cents: number
        }
        ComputedFields: never
        Insert: {
          actor_sub?: string | null
          created_at: string
          id: string
          kind: string
          note: string
          product_id: string
          quantity_delta: number
          request_key?: string | null
          stock_after: number
          stock_before: number
          unit_cost_cents: number
        }
        Update: {
          actor_sub?: string | null
          created_at?: string
          id?: string
          kind?: string
          note?: string
          product_id?: string
          quantity_delta?: number
          request_key?: string | null
          stock_after?: number
          stock_before?: number
          unit_cost_cents?: number
        }
        Relationships: [
          {
            foreignKeyName: "stock_movements_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      supplies: {
        Row: {
          id: string
          minimum_milli: number
          name: string
          stock_milli: number
          unit: string
          unit_cost_cents: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id: string
          minimum_milli?: number
          name: string
          stock_milli?: number
          unit: string
          unit_cost_cents?: number
          updated_at: string
        }
        Update: {
          id?: string
          minimum_milli?: number
          name?: string
          stock_milli?: number
          unit?: string
          unit_cost_cents?: number
          updated_at?: string
        }
        Relationships: []
      }
      supply_movements: {
        Row: {
          actor: string
          completion_id: string | null
          created_at: string
          id: string
          kind: string
          note: string
          quantity_milli: number
          supply_id: string
          unit_cost_cents: number
        }
        ComputedFields: never
        Insert: {
          actor: string
          completion_id?: string | null
          created_at: string
          id: string
          kind: string
          note: string
          quantity_milli: number
          supply_id: string
          unit_cost_cents: number
        }
        Update: {
          actor?: string
          completion_id?: string | null
          created_at?: string
          id?: string
          kind?: string
          note?: string
          quantity_milli?: number
          supply_id?: string
          unit_cost_cents?: number
        }
        Relationships: [
          {
            foreignKeyName: "supply_movements_completion_id_fkey"
            columns: ["completion_id"]
            isOneToOne: false
            referencedRelation: "service_completions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supply_movements_supply_id_fkey"
            columns: ["supply_id"]
            isOneToOne: false
            referencedRelation: "supplies"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      can_manage_plan: { Args: Record<PropertyKey, never>; Returns: boolean }
      current_plan: { Args: Record<PropertyKey, never>; Returns: string }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      my_professional_id: { Args: Record<PropertyKey, never>; Returns: string }
      plan_allows: { Args: { _module: string }; Returns: boolean }
      salon_block_interval: {
        Args: {
          _date: string
          _old?: string[]
          _pid?: string
          _slots: string[]
          _user: string
        }
        Returns: undefined
      }
      salon_can_manage: {
        Args: { _pid: string; _user: string }
        Returns: boolean
      }
      salon_cancel: { Args: { _id: string }; Returns: undefined }
      salon_change_booking: {
        Args: {
          _action: string
          _date?: string
          _id: string
          _slots?: string[]
          _time?: string
          _user: string
        }
        Returns: undefined
      }
      salon_checkout: {
        Args: {
          _email: string
          _items: Json
          _method: string
          _name: string
          _phone: string
          _request: string
          _user: string
        }
        Returns: Json
      }
      salon_create_booking: {
        Args: {
          _date: string
          _method: string
          _name: string
          _phone: string
          _service: string
          _slots: string[]
          _time: string
          _user: string
        }
        Returns: string
      }
      salon_expire_pix: { Args: Record<PropertyKey, never>; Returns: undefined }
      salon_inventory: {
        Args: {
          _cost: number
          _kind: string
          _note: string
          _product: string
          _quantity: number
          _request: string
          _user: string
        }
        Returns: undefined
      }
      salon_occupancy: {
        Args: { _date: string; _pid?: string }
        Returns: {
          slot: string
        }[]
      }
      salon_order_update: {
        Args: { _id: string; _payment: string; _status: string; _user: string }
        Returns: undefined
      }
      salon_supply_action: {
        Args: { _body: Json; _user: string }
        Returns: undefined
      }
    }
    Enums: {
      app_role: "admin" | "user"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "user"],
    },
  },
} as const
