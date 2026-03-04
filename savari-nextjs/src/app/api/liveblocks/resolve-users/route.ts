import { inArray } from "drizzle-orm";
import { NextRequest } from "next/server";
import { db } from "~/db/drizzle";
import { user } from "~/db/schema/auth-schema";
import { auth } from "~/lib/auth/auth";

export async function POST(request: NextRequest) {
  try {
    
    // Verify the request is authenticated
    let session;
    try {
      session = await auth.api.getSession({
        headers: request.headers
      });
    } catch (authError) {
      return new Response("Authentication failed", { status: 401 });
    }

    if (!session?.user) {
      return new Response("Unauthorized", { status: 401 });
    }


    const { userIds } = await request.json();

    if (!userIds || !Array.isArray(userIds)) {
      return new Response("Invalid userIds", { status: 400 });
    }


    // Fetch all users by their IDs with retry logic
    let users;
    try {
      users = await db
        .select({
          id: user.id,
          name: user.name,
          email: user.email,
          image: user.image,
        })
        .from(user)
        .where(inArray(user.id, userIds));
    } catch (dbError) {
      // Return fallback users instead of failing completely
      const fallbackUsers = userIds.map(userId => ({
        id: userId,
        name: 'User (DB Error)',
        avatar: undefined,
        email: undefined,
      }));
      
      return new Response(JSON.stringify(fallbackUsers), {
        status: 200,
        headers: {
          'Content-Type': 'application/json',
        },
      });
    }


    // Map the results back to the requested userIds
    const resolvedUsers = userIds.map(userId => {
      const foundUser = users.find(u => u.id === userId);
      
      if (foundUser) {
        const resolved = {
          id: userId,
          name: foundUser.name || foundUser.email?.split('@')[0] || 'User',
          avatar: foundUser.image || undefined,
          email: foundUser.email || undefined,
        };
        return resolved;
      }

      // Fallback for users not found
      const fallback = {
        id: userId,
        name: 'Unknown User',
        avatar: undefined,
        email: undefined,
      };
      return fallback;
    });


    return new Response(JSON.stringify(resolvedUsers), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
      },
    });

  } catch (error) {
    
    // Try to parse userIds from request for fallback
    let fallbackUsers = [];
    try {
      const { userIds } = await request.json();
      if (Array.isArray(userIds)) {
        fallbackUsers = userIds.map(userId => ({
          id: userId,
          name: 'User (Error)',
          avatar: undefined,
          email: undefined,
        }));
      }
    } catch {
      // Ignore JSON parse errors
    }

    if (fallbackUsers.length > 0) {
      return new Response(JSON.stringify(fallbackUsers), {
        status: 200,
        headers: {
          'Content-Type': 'application/json',
        },
      });
    }

    return new Response(`Internal server error: ${error instanceof Error ? error.message : 'Unknown error'}`, { status: 500 });
  }
} 