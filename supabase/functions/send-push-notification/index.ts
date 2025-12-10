import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2"

const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send"

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    // Parse and validate request body
    const body = await req.json().catch(() => null)
    if (!body?.record) {
      return new Response(
        JSON.stringify({ error: "Missing record in request body" }), 
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const { record } = body
    const { recipient_id, title, body: notificationBody, data } = record

    // Validate required fields
    if (!recipient_id || !title) {
      return new Response(
        JSON.stringify({ error: "Missing required fields: recipient_id, title" }), 
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    )

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("push_token")
      .eq("id", recipient_id)
      .single()

    if (profileError) {
      console.error("Error fetching profile:", profileError)
      return new Response(
        JSON.stringify({ error: "Failed to fetch recipient profile" }), 
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    if (!profile?.push_token) {
      // Not an error - user just doesn't have push enabled
      return new Response(
        JSON.stringify({ skipped: true, reason: "No push token for recipient" }), 
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const response = await fetch(EXPO_PUSH_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        to: profile.push_token,
        sound: "default",
        title,
        body: notificationBody,
        data: data || {},
      }),
    })

    if (!response.ok) {
      const errorText = await response.text()
      console.error("Expo push error:", errorText)
      return new Response(
        JSON.stringify({ error: "Failed to send push notification" }), 
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const result = await response.json()

    // Mark notification as sent
    const { error: updateError } = await supabase
      .from("notifications")
      .update({ sent: true })
      .eq("id", record.id)

    if (updateError) {
      console.error("Error marking notification as sent:", updateError)
      // Don't fail the request - the push was sent successfully
    }

    return new Response(
      JSON.stringify({ success: true, result }), 
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  } catch (error) {
    console.error("Unexpected error:", error)
    return new Response(
      JSON.stringify({ error: error.message || "Internal server error" }), 
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})