import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateCampaignMembers1797858693649 implements MigrationInterface {
  name = 'CreateCampaignMembers1797858693649';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "campaigns" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "name" character varying(60) NOT NULL,
        "description" character varying(2000),
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "campaigns_pkey" PRIMARY KEY ("id")
      )`,
    );
    await queryRunner.query(
      `CREATE TABLE "campaign_members" (
        "campaign_id" uuid NOT NULL,
        "user_id" uuid NOT NULL,
        "role" character varying(10) NOT NULL,
        "joined_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "campaign_members_role_check" CHECK ("role" IN ('gm', 'player')),
        CONSTRAINT "campaign_members_pkey" PRIMARY KEY ("campaign_id", "user_id")
      )`,
    );
    await queryRunner.query(
      `CREATE INDEX "campaign_members_user_id_idx" ON "campaign_members" ("user_id")`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "campaign_members_one_gm_key" ON "campaign_members" ("campaign_id")
        WHERE "role" = 'gm'`,
    );
    await queryRunner.query(
      `ALTER TABLE "campaign_members" ADD CONSTRAINT "campaign_members_campaign_id_fkey"
        FOREIGN KEY ("campaign_id") REFERENCES "campaigns"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "campaign_members" ADD CONSTRAINT "campaign_members_user_id_fkey"
        FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "campaign_members"`);
    await queryRunner.query(`DROP TABLE "campaigns"`);
  }
}
