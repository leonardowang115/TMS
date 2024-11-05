function logmsg(msg) {
  common.getLogger("**********md_system_query_event.js**********").info(msg);
}

eventHandlers.mdSystemQueryInsertBefore = function ($, event) {
  var data = event.data.data;
  var lines = data.line.rows; //接口明细
  var header = data.header; //外部系统

  var checkList = $.queryService.select("md_external_system").eq("code",header.code).findAll()
  if (checkList != null && checkList.size() > 0) {
    var args = [header.code];
    var msg = $.getProject().getMessageSourceAccessor().getMessage("response.md_system_query_event.insertSameCode", args, "默认内容");
    logmsg("=======msg=======" + msg);
    throw msg;
  }
}

eventHandlers.mdSystemQueryUpdateBefore = function ($, event) {
  var data = event.data.data;
  var lines = data.line.rows; //接口明细
  var header = data.header; //外部系统

  var checkList = $.queryService.select("md_external_system").eq("code",header.code).ne("id",header.id).findAll()
  if (checkList != null && checkList.size() > 0) {
    var args = [header.code];
    var msg = $.getProject().getMessageSourceAccessor().getMessage("response.md_system_query_event.updateSameCode", args, "默认内容");
    logmsg("=======msg=======" + msg);
    throw msg;
  }
}
