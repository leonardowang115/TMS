function logmsg(msg){
	common.getLogger("elane_task").info("========" + msg + "========")
}

/**
 * 定时获取亿蓝海Token
 * 执行频率：0 0 8 * * ?
 * @author joey.shen 20230213
 */
tasks.createDailyElaneToken = function($, taskContext, args){
	common.getElaneToken($, "ocean");
	common.getElaneToken($, "ship");
	common.getElaneToken($, "road");
	common.getElaneMapToken($, "map");
}

/**
 * 定时更新运输地点围栏信息
 * 执行频率：0 10 0/6 * * ?
 * @author joey.shen 20230303
 */
tasks.dailyUpdateFenceInfo = function($, taskContext, args){
	var fenceLabel = $.getSpringBean("choiceService").getLabel("elaneFenceStatus", "3");
	var locations = $.queryService.select("location").eq("attribute15", fenceLabel).findAll();// 需要更新的地点
	logmsg("======需要更新的地点为"+common.toJson(locations))
	locations.forEach(function(location){
		common.getElaneLocationInfo($, location);
	})
}
