function logmsg(msg){
  common.getLogger("********query_paging_event.js********").info(msg)
}

eventHandlers.lw_podQueryt_paging_before = function ($, event) {
  logmsg("========lw_podQueryt_paging_before========")
  logmsg("=====before_paging_user=====" + $.userName)
  logmsg("=====before_paging_date=====" + new Date())
}
eventHandlers.lw_podQueryt_paging_after = function ($, event) {
  logmsg("========lw_podQueryt_paging_after========")
  logmsg("=====after_paging_user=====" + $.userName)
  logmsg("=====after_paging_date=====" + new Date())
}

eventHandlers.shipment_with_costCn_hwQueryt_paging_before = function ($, event) {
  logmsg("========shipment_with_costCn_hwQueryt_paging_before========")
  logmsg("=====before_paging_user=====" + $.userName)
  logmsg("=====before_paging_date=====" + new Date())
}
eventHandlers.shipment_with_costCn_hwQueryt_paging_after = function ($, event) {
  logmsg("========shipment_with_costCn_hwQueryt_paging_after========")
  logmsg("=====after_paging_user=====" + $.userName)
  logmsg("=====after_paging_date=====" + new Date())
}

eventHandlers.shipment_with_costCnQueryt_paging_before = function ($, event) {
  logmsg("========shipment_with_costCnQueryt_paging_before========")
  logmsg("=====before_paging_user=====" + $.userName)
  logmsg("=====before_paging_date=====" + new Date())
}
eventHandlers.shipment_with_costCnQueryt_paging_after = function ($, event) {
  logmsg("========shipment_with_costCnQueryt_paging_after========")
  logmsg("=====after_paging_user=====" + $.userName)
  logmsg("=====after_paging_date=====" + new Date())
}
