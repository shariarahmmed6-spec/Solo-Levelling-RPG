import commonCrateImg from '../../assets/images/cache_common_crate_1795106128177.jpg';
import rareCrateImg from '../../assets/images/cache_rare_crate_1795106126416.jpg';
import epicCrateImg from '../../assets/images/cache_epic_crate_1795106126124.jpg';
import legendaryCrateImg from '../../assets/images/cache_legendary_crate_1795106127855.jpg';
import { SupplyCrateId } from '../../types';

export const SUPPLY_CACHE_IMAGES: Record<SupplyCrateId, string> = {
  crate_common: commonCrateImg,
  chest_rare: rareCrateImg,
  chest_epic: epicCrateImg,
  chest_legendary: legendaryCrateImg
};
