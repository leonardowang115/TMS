function logmsg(msg) {
    common.getLogger("**********md_carrier_query_event.js**********").info(msg);
}
//承运商新增之前
eventHandlers.md_carrier_query_insert_before = function ($, event) {
    var data = event.data.data;
    logmsg("====更新之前的data为"+common.toJson(data))
    if (common.isNullOrEmpty(data.header.code)){
        data.header.code="CA"+$.businessNumberService.generateByCode("carrier_code");
    }
}