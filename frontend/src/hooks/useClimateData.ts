import { useQuery } from "@tanstack/react-query";

import { getClimateData } from "../services/api";

export function useClimateData(zone = "III") {
  return useQuery({
    queryKey: ["climate-data", zone],
    queryFn: () => getClimateData(zone)
  });
}
