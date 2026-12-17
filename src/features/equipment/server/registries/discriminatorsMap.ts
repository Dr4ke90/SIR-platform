import Printer from "@/features/equipment/server/models/discriminators/printerDiscriminator";
import Router from "@/features/equipment/server/models/discriminators/routerDiscriminator";
import { Model } from "mongoose";
import Laptop from "@/features/equipment/server/models/discriminators/laptopDiscriminator";
import Desktop from "@/features/equipment/server/models/discriminators/desktopDiscriminator";
import TabletModel from "@/features/equipment/server/models/discriminators/tabletDiscriminator";
import MobilePhoneModel from "@/features/equipment/server/models/discriminators/mobilePhoneDiscriminator";
import SsdNvme from "@/features/equipment/server/models/discriminators/ssdNvmeDiscriminator";
import ViolentFan from "@/features/equipment/server/models/discriminators/violentFanDiscriminator";
import HdmiAdaptor from "@/features/equipment/server/models/discriminators/hdmiAdaptorDiscriminator";
import Keyboard from "@/features/equipment/server/models/discriminators/keyboardDiscriminator";
import SsdSata from "@/features/equipment/server/models/discriminators/ssdSataDiscriminator";
import memorieRam from "@/features/equipment/server/models/discriminators/ramDiscriminator";
import Mouse from "@/features/equipment/server/models/discriminators/mouseDiscriminator";

const discriminatorsMap: Record<string, Model<any>> = {
  Multifunctionala: Printer,
  Router: Router,
  Laptop: Laptop,
  Desktop: Desktop,
  Tableta: TabletModel,
  Telefon: MobilePhoneModel,
  Suflanta: ViolentFan,
  Tastatura: Keyboard,
  Mouse: Mouse,
  "Adaptor HDMI": HdmiAdaptor,
  "Memorie RAM": memorieRam,
  "SSD NVMe": SsdNvme,
  "SSD Sata": SsdSata,
};

export default discriminatorsMap;
