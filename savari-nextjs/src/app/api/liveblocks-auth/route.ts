import { Liveblocks } from "@liveblocks/node";
import { eq } from "drizzle-orm";
import { NextRequest } from "next/server";
import { db } from "~/db/drizzle";
import { jobs } from "~/db/schema/jobs-schema";
import { auth } from "~/lib/auth/auth";

// Initialize Liveblocks client lazily to avoid build-time issues
let liveblocks: Liveblocks | null = null;

function getLiveblocks() {
  if (!liveblocks) {
    const secret = process.env.LIVEBLOCKS_SECRET_KEY;
    if (!secret) {
      throw new Error("LIVEBLOCKS_SECRET_KEY is not configured");
    }
    liveblocks = new Liveblocks({ secret });
  }
  return liveblocks;
}

export async function POST(request: NextRequest) {
  try {

    const session = await auth.api.getSession({
      headers: request.headers
    });

    if (!session?.user) {
      return new Response("Unauthorized", { status: 401 });
    }


    const { room } = await request.json();

    if (!room) {
      return new Response("Room ID is required", { status: 400 });
    }


    // For job rooms, verify access if activeOperatorId is available
    if (room.startsWith('job-') && session.user.activeOperatorId) {
      const jobId = room.replace('job-', '');

      const [jobRecord] = await db
        .select({ operatorId: jobs.operatorId })
        .from(jobs)
        .where(eq(jobs.id, parseInt(jobId)))
        .limit(1);

      if (!jobRecord) {
        return new Response("Job not found", { status: 404 });
      }

      if (jobRecord.operatorId !== session.user.activeOperatorId) {
        return new Response("Access denied - job belongs to different operator", { status: 403 });
      }
    }

    const userInfo = {
      name: session.user.name || session.user.email?.split('@')[0] || 'User',
      avatar: session.user.image || undefined,
      email: session.user.email || undefined,
      operatorId: session.user.activeOperatorId || 'default',
    };




    const roomSession = getLiveblocks().prepareSession(session.user.id, {
      userInfo,
    });

    roomSession.allow(room, roomSession.FULL_ACCESS);

    const { status, body } = await roomSession.authorize();

    return new Response(body, { status });
  } catch (error) {
    return new Response(`Internal server error: ${error instanceof Error ? error.message : 'Unknown error'}`, { status: 500 });
  }
} 