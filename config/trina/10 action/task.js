function logmsg(msg){
  common.getLogger("task").info(msg);
}
tasks.xxErpIdTask = function($, taskContext, args) {
  $.jdbcTemplate.update("call GLOGOWNER.XX_ERP_ID(0)");
}
//地点同步亿海蓝异步方法
tasks.update_elane_location_task = function ($, taskContext, args) {
  logmsg("=========测试异步2333")
  var result=JSON.parse(args[0]);
  var location=args[1]
  logmsg("=====result为"+result)
  logmsg("=====location为"+location)
  if(result.status == "0"){
    location.put("attribute14", result.data.fenceNo)
    var fenceLabel = $.getSpringBean("choiceService").getLabel("elaneFenceStatus", result.data.fenceStatus);
    location.put("attribute15", fenceLabel);
    location.put("radius", result.data.radius);
    location.put("shape", result.data.shape);
    location.put("path", result.data.path);
    if (!common.isNullOrEmpty(result.data.lat)){
      location.put("elane_lat", result.data.lat)
    }
    if (!common.isNullOrEmpty(result.data.lng)){
      location.put("elane_lng", result.data.lng)
    }
    $.queryService.update("location", location,"attribute14","attribute15","radius","shape","path","elane_lat","elane_lng");
  }
}