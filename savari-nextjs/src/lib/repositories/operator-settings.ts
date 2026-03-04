import { eq } from "drizzle-orm";
import { db } from "~/db/drizzle";
import { operatorSetting as operatorSettings } from "~/db/schema/operator-settings-schema";
import type { SettingsData } from "~/lib/validations/operator-settings";

export class OperatorSettingsRepository {
    async findByOperatorId(operatorId: string) {
        const [result] = await db
            .select()
            .from(operatorSettings)
            .where(eq(operatorSettings.operatorId, operatorId))
            .limit(1);
        return result || null;
    }

    async upsert(operatorId: string, userId: string, data: SettingsData) {
        const existing = await this.findByOperatorId(operatorId);
        const now = new Date();

        if (existing) {
            const [result] = await db.update(operatorSettings)
                .set({
                    ...data,
                    updatedAt: now,
                    updatedBy: userId
                })
                .where(eq(operatorSettings.operatorId, operatorId))
                .returning();
            return result;
        }

        const [result] = await db.insert(operatorSettings)
            .values({
                id: crypto.randomUUID(),
                operatorId,
                userId,
                ...data,
                createdBy: userId,
                updatedBy: userId,
                createdAt: now,
                updatedAt: now,
            })
            .returning();
        return result;
    }
}