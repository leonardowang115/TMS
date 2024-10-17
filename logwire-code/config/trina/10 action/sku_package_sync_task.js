function logmsg(msg){
    common.getLogger("********sku_package_sync_task********").info(msg);
}

tasks.skuPackageSyncTask = function ($, taskContext, args) {
    var requests = common.hashMap();
    var pageDto = common.hashMap();
    var page = 1;
    pageDto.put("pageNum", page);
    pageDto.put("pageSize", "1000");
    requests.put("pageDto", pageDto);
    $.queryService.delete("sku_package_v").execute();
    var returnToken = $.getSpringBean("AdapterProtocolService").output(null, "sku_package_sync", requests);
    logmsg("the exchangeRateInformation is " + returnToken);
    totalPages = JSON.parse(returnToken).data.pages;
    for (; page+1 <= totalPages; page++) {
        pageDto.put("pageNum", page);
        requests.put("pageDto", pageDto);
        var returnToken = $.getSpringBean("AdapterProtocolService").output(null, "sku_package_sync", requests);
        logmsg("the skuPackageSyncTask for is " +returnToken);
    }
    logmsg("the skuPackageSyncTask is success "+ totalPages);
}
