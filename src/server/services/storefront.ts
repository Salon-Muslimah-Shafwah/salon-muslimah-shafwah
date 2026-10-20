import { db } from "@/server/db";

export async function getStorefront() {
  const [services, settings, hours, categories] = await Promise.all([
    db.service.findMany({
      where: { active: true },
      take: 4,
      orderBy: { name: "asc" },
      include: { category: true },
    }),
    db.businessSettings.findUniqueOrThrow({
      where: { id: 1 },
      select: {
        name: true,
        address: true,
        whatsapp: true,
        demoMode: true,
        cancellationHours: true,
      },
    }),
    db.businessHours.findMany({ orderBy: { weekday: "asc" } }),
    db.serviceCategory.findMany({
      where: { services: { some: { active: true } } },
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        _count: { select: { services: { where: { active: true } } } },
      },
    }),
  ]);
  return { services, settings, hours, categories };
}
