-- O motorista informa quantos passageiros embarcaram (substitui a contagem de aparelhos por IP).
ALTER TABLE "Trip" ADD COLUMN "passengerCount" INTEGER;

-- DropTable
DROP TABLE "TripViewer";
