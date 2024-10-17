actions.pod_del =function($,namespace, request, response){
	var queryName = namespace;
    var actionData = request.body
    var query = $.query(queryName);
    var rows = actionData.selectedRows
    var queryService = $.queryService
	var textthrow =''
	rows.forEach(function(row){
		if (row.pod_count == 0){
			$.queryService.delete("claim").eq("attribute1",row.pod_no).execute()
			$.queryService.delete("lw_pod").eq("pod_no",row.pod_no).execute()			
		}
		else{
			textthrow=textthrow + row.pod_no +" "
		}
	})	 
	if (_isNullOrEmpty(textthrow)){
		response.message= "货单编号删除完成"
		
	}
	else{
		throw '货单编号 ' + textthrow + '已存在回单图片，不能删除'
	}
	var sid =rows[0].shipment_gid
	var nextvalSql ="select count(1) cou from tri_lw_pod where shipment_gid='"+sid+"'"
	var nextvalList = $.getQueryService().getJdbcTemplate().queryForList(nextvalSql)
	var pod_num = nextvalList.get(0).get("cou")
	var bs_data = $.queryService.select("shipment")
	.eq("shipment_gid",sid)
	.find()
	bs_data.put("attribute_number6",pod_num)
	$.queryService.update("shipment",bs_data,"attribute_number6")
	

}

actions.pod_del.namespace='lw_podQuery'
actions.pod_del.action='pod_del'
